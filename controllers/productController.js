// controllers/productController.js
import mongoose from "mongoose";
import Product from "../models/product.js";
import PDFDocument from "pdfkit";

/* ---------------- RBAC helper ---------------- */
// Normalize role strings so these are treated the same:
// "inventoryManager", "inventory-manager", "inventory_manager" -> "inventorymanager"
function normalizeRole(r) {
  return String(r || "").toLowerCase().replace(/[\s_-]/g, "");
}
// Keep the allowed roles in normalized form
const INV_ROLES = ["admin", "inventorymanager"]; // central place to edit
function requireRole(req, res, roles = INV_ROLES) {
  // req.user is set by your global verifyJWT middleware
  if (!req.user) {
    res.status(401).json({ success: false, message: "Unauthenticated" });
    return false;
  }
  const userRole = normalizeRole(req.user.role);
  const allowed = new Set((roles || []).map(normalizeRole));
  if (!allowed.has(userRole)) {
    res.status(403).json({ success: false, message: "Forbidden" });
    return false;
  }
  return true;
}

/* --------------- shared helpers --------------- */
function normalizeBody(body = {}) {
  const normalized = { ...body };
  if (normalized.cost != null && normalized.labeledPrice == null) {
    normalized.labeledPrice = normalized.cost;
    delete normalized.cost;
  }
  return normalized;
}
function isObjectId(id) {
  return mongoose.isValidObjectId(id);
}
function buildFilterFromQuery(q = {}) {
  const { category, brand, search, productId, minPrice, maxPrice, inStock } = q;
  const filter = {};
  if (category) filter.category = category;
  if (brand) filter.brand = brand;
  if (productId) filter.productId = productId;

  if (minPrice != null || maxPrice != null) {
    filter.price = {};
    if (minPrice != null) filter.price.$gte = Number(minPrice);
    if (maxPrice != null) filter.price.$lte = Number(maxPrice);
  }

  if (typeof inStock === "string") {
    if (inStock.toLowerCase() === "true") filter.stock = { $gt: 0 };
    if (inStock.toLowerCase() === "false") filter.stock = { $lte: 0 };
  }

  if (search) {
    const rx = { $regex: search, $options: "i" };
    filter.$or = [{ name: rx }, { altNames: rx }];
  }
  return filter;
}

/* -------------------- CRUD -------------------- */

/** PROTECTED: Create */
export const createProduct = async (req, res) => {
  if (!requireRole(req, res)) return;
  try {
    const data = normalizeBody(req.body);
    const product = new Product(data);
    await product.save();
    res.status(201).json({
      success: true,
      message: "Product created successfully",
      data: product,
    });
  } catch (error) {
    if (error?.code === 11000) {
      const fields = Object.keys(error.keyPattern || {});
      return res
        .status(409)
        .json({ success: false, message: `Duplicate value for: ${fields.join(", ")}` });
    }
    res.status(400).json({ success: false, message: error.message });
  }
};

/** PUBLIC: List products for homepage & search (NO auth required) */
export const getProducts = async (req, res) => {
  try {
    const filter = buildFilterFromQuery(req.query);
    const products = await Product.find(filter);
    res.status(200).json({ success: true, data: products });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/** PUBLIC: Get one product by _id OR productId (NO auth required) */
export const getProductById = async (req, res) => {
  try {
    const { id } = req.params;
    const product = isObjectId(id)
      ? await Product.findById(id)
      : await Product.findOne({ productId: id });

    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }
    res.status(200).json({ success: true, data: product });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/** PROTECTED: Update */
export const updateProduct = async (req, res) => {
  if (!requireRole(req, res)) return;
  try {
    const { id } = req.params;
    const data = normalizeBody(req.body);
    const query = isObjectId(id) ? { _id: id } : { productId: id };

    const product = await Product.findOneAndUpdate(query, data, {
      new: true,
      runValidators: true,
    });

    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }
    res.status(200).json({
      success: true,
      message: "Product updated successfully",
      data: product,
    });
  } catch (error) {
    if (error?.code === 11000) {
      const fields = Object.keys(error.keyPattern || {});
      return res
        .status(409)
        .json({ success: false, message: `Duplicate value for: ${fields.join(", ")}` });
    }
    res.status(400).json({ success: false, message: error.message });
  }
};

/** PROTECTED: Delete */
export const deleteProduct = async (req, res) => {
  if (!requireRole(req, res)) return;
  try {
    const { id } = req.params;
    const product = isObjectId(id)
      ? await Product.findByIdAndDelete(id)
      : await Product.findOneAndDelete({ productId: id });

    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }
    res.status(200).json({ success: true, message: "Product deleted successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/** PROTECTED: Set stock (absolute) */
export const updateStock = async (req, res) => {
  if (!requireRole(req, res)) return;
  try {
    const { id } = req.params;
    const { quantity } = req.body;

    if (quantity == null || Number(quantity) < 0) {
      return res.status(400).json({ success: false, message: "Invalid stock quantity" });
    }

    const query = isObjectId(id) ? { _id: id } : { productId: id };
    const product = await Product.findOne(query);
    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    product.stock = Number(quantity);
    await product.save();

    res.status(200).json({
      success: true,
      message: "Stock updated successfully",
      data: product,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/* ----------------- PDF REPORT ----------------- */
/** PROTECTED: inventory report (A4 landscape, themed & paginated) */
export const getProductsReportPdf = async (req, res) => {
  if (!requireRole(req, res)) return;
  try {
    const filter = buildFilterFromQuery(req.query);
    const products = await Product.find(filter).sort({ category: 1, name: 1 }).lean();

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'inline; filename="inventory-report.pdf"');

    // --- PDF setup (A4 landscape) ---
    const doc = new PDFDocument({
      size: "A4",
      layout: "landscape",
      margin: 36,
    });
    doc.pipe(res);

    // --- Theme (Blue Horizon-ish) ---
    const colors = {
      titleBar: "#CFE1FF",
      headerRow: "#D9E7FF",
      rowAlt: "#F3F8FF",
      grid: "#B7CCF5",
      text: "#1E3A8A",
      textDark: "#163675",
      faint: "#6B7280",
    };

    const page = () => ({ w: doc.page.width, h: doc.page.height, ml: doc.page.margins.left, mr: doc.page.margins.right, mt: doc.page.margins.top, mb: doc.page.margins.bottom });
    const tableWidth = () => page().w - page().ml - page().mr;
    const maxY = () => page().h - page().mb - 46; // keep room for footer

    // --- Columns (fit exactly 770pt table width on A4-landscape with 36pt margins) ---
    // ID 100 • Name 280 (wrap) • Brand 120 • Category 150 • Price 80 (right) • Stock 40 (right)
    const cols = [
      { key: "productId", label: "ID",       width: 100 },
      { key: "name",      label: "Name",     width: 280, wrap: true },
      { key: "brand",     label: "Brand",    width: 120 },
      { key: "category",  label: "Category", width: 150 },
      { key: "price",     label: "Price",    width: 80,  align: "right" },
      { key: "stock",     label: "Stock",    width: 40,  align: "right" },
    ];
    // Nudge Name width to fill exactly, in case of rounding
    {
      const sum = cols.reduce((s, c) => s + c.width, 0);
      const gap = tableWidth() - sum;
      if (gap) cols[1].width += gap;
    }

    // --- Helpers ---
    const currency = (n) =>
      typeof n === "number"
        ? n.toLocaleString(undefined, { style: "currency", currency: "USD" })
        : "";

    const lineClamp = (text, maxWidth, pdfDoc, maxLines = 2) => {
      const words = String(text || "").split(/\s+/);
      const out = [];
      let line = "";
      for (const w of words) {
        const test = line ? line + " " + w : w;
        const width = pdfDoc.widthOfString(test, { size: 10 });
        if (width <= maxWidth) {
          line = test;
        } else {
          if (line) out.push(line);
          else out.push(w);
          line = w;
          if (out.length === maxLines - 1) break;
        }
      }
      out.push(line);
      if (out.length > maxLines) out.length = maxLines;
      const original = words.join(" ");
      const joined = out.join(" ");
      if (original !== joined) {
        let last = (out[maxLines - 1] || "") + "…";
        while (pdfDoc.widthOfString(last, { size: 10 }) > maxWidth && last.length > 1) {
          last = last.slice(0, -2) + "…";
        }
        out[maxLines - 1] = last;
      }
      return out;
    };

    const drawTitleBar = () => {
      const p = page();
      const y0 = p.mt - 6;
      doc.save();
      doc.rect(p.ml - 2, y0, tableWidth() + 4, 28).fill(colors.titleBar);
      doc.restore();

      doc.fillColor(colors.text).fontSize(18).text("TechNova • Inventory Report", p.ml + 12, y0 + 6, { continued: true });
      doc.fontSize(10).fillColor(colors.faint).text(`${new Date().toLocaleString()}`, p.ml + 12, y0 + 10, {
        align: "right",
        width: tableWidth() - 24,
      });
      doc.moveDown(0.4);
    };

    const drawFiltersLine = () => {
      const filterText =
        Object.keys(req.query).length ? JSON.stringify(req.query) : "None";
      doc.fontSize(10).fillColor(colors.faint).text(`Filters: ${filterText}`, page().ml, doc.y + 2);
      doc.moveDown(0.5);
    };

    const drawTableHeader = () => {
      const p = page();
      const x0 = p.ml;
      let y0 = doc.y + 4;

      // header background
      doc.save();
      doc.rect(x0 - 2, y0, tableWidth() + 4, 20).fill(colors.headerRow);
      doc.restore();

      // header texts
      let x = x0;
      doc.fontSize(11).fillColor(colors.textDark);
      cols.forEach((c) => {
        doc.text(c.label, x + 8, y0 + 5, { width: c.width - 16, align: c.align || "left" });
        x += c.width;
      });

      // bottom line + vertical grid
      doc
        .moveTo(x0, y0 + 20)
        .lineTo(x0 + tableWidth(), y0 + 20)
        .strokeColor(colors.grid)
        .lineWidth(0.75)
        .stroke();

      drawVerticalGrid(y0, y0 + 20);
      return y0 + 20;
    };

    const drawVerticalGrid = (yTop, yBottom) => {
      const p = page();
      let x = p.ml;
      doc.strokeColor(colors.grid).lineWidth(0.75);
      cols.forEach((c, i) => {
        doc.moveTo(x, yTop).lineTo(x, yBottom).stroke();
        x += c.width;
      });
      // right bound
      doc.moveTo(p.ml + tableWidth(), yTop).lineTo(p.ml + tableWidth(), yBottom).stroke();
    };

    const drawFooterTotals = (count, totalEst) => {
      const p = page();
      const y0 = doc.y + 8;
      const h = 26;

      // footer band
      doc.save();
      doc.rect(p.ml - 2, y0, tableWidth() + 4, h).fill(colors.headerRow);
      doc.restore();

      // left: total items
      doc.fontSize(12).fillColor(colors.textDark).text(`Total items: ${count}`, p.ml + 12, y0 + 6);

      // right: total estimation
      doc.text(
        `Total estimation (price × stock): ${currency(totalEst)}`,
        p.ml,
        y0 + 6,
        { align: "right", width: tableWidth() - 12 }
      );
      doc.moveDown(1.5);
    };

    const startNewPage = () => {
      drawTitleBar();
      drawFiltersLine();
      doc.y = drawTableHeader();
    };

    // first page header
    startNewPage();

    // --- Rows ---
    let y = doc.y;
    let rowIndex = 0;
    let totalEst = 0;

    products.forEach((p) => {
      const row = {
        productId: p.productId ?? "",
        name: p.name ?? "",
        brand: p.brand ?? "",
        category: p.category ?? "",
        price: currency(p.price),
        stock: String(p.stock ?? ""),
      };

      // compute row height (only 'name' wraps)
      let rowH = 20;
      const wraps = {};
      const nameCol = cols.find((c) => c.key === "name");
      if (nameCol) {
        const lines = lineClamp(row[nameCol.key], nameCol.width - 16, doc, 2);
        wraps[nameCol.key] = lines;
        rowH = Math.max(rowH, 6 + lines.length * 12);
      }

      // page break
      if (y + rowH > maxY()) {
        doc.addPage();
        startNewPage();
        y = doc.y;
        rowIndex = 0;
      }

      // zebra background
      if (rowIndex % 2 === 1) {
        doc.save();
        doc.rect(page().ml - 2, y, tableWidth() + 4, rowH).fill(colors.rowAlt);
        doc.restore();
      }

      // draw row text
      let x = page().ml;
      doc.fontSize(10).fillColor(colors.text);
      cols.forEach((c) => {
        if (c.key === "name" && wraps[c.key]) {
          wraps[c.key].forEach((ln, i) => {
            doc.text(ln, x + 8, y + 4 + i * 12, {
              width: c.width - 16,
              align: c.align || "left",
            });
          });
        } else {
          doc.text(String(row[c.key] ?? ""), x + 8, y + 4, {
            width: c.width - 16,
            align: c.align || "left",
          });
        }
        x += c.width;
      });

      // row bottom line + vertical grid
      doc
        .moveTo(page().ml, y + rowH)
        .lineTo(page().ml + tableWidth(), y + rowH)
        .strokeColor(colors.grid)
        .lineWidth(0.75)
        .stroke();

      drawVerticalGrid(y, y + rowH);

      y += rowH;
      rowIndex += 1;

      // running estimation: price * stock (using raw numbers)
      totalEst += (Number(p.price) || 0) * (Number(p.stock) || 0);
    });

    // --- Footer totals (same page style) ---
    doc.y = y;
    drawFooterTotals(products.length, totalEst);

    doc.end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

/* --------------- Low stock alerts --------------- */
/** PROTECTED: keep internal */
export const getLowStock = async (req, res) => {
  if (!requireRole(req, res)) return;
  try {
    const min = Number.isFinite(Number(req.query.min)) ? Number(req.query.min) : 5;
    const products = await Product.find({ stock: { $lt: min } })
      .select("productId name stock labeledPrice")
      .sort({ stock: 1 })
      .lean();

    res.status(200).json({
      success: true,
      min,
      count: products.length,
      data: products,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
