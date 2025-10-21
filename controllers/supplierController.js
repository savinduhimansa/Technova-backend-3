// controllers/supplierController.js
import mongoose from "mongoose";
import Supplier from "../models/suppliers.js";

/* ---------- Role gate (accept User or Staff) ---------- */
const ALLOWED_INV_ROLES = new Set([
  "admin",
  "inventorymanager",
  "inventory-manager",
  "inventory_manager",
]);

function extractRoles(req) {
  const out = [];
  const push = (r) => r && out.push(String(r).toLowerCase());
  push(req?.user?.role);
  push(req?.staff?.role);
  push(req?.employee?.role);
  return out;
}

function deny(res, code, message) {
  return res.status(code).json({ success: false, message });
}

function requireInventoryAccess(req, res) {
  const roles = extractRoles(req);
  if (roles.length === 0) return deny(res, 401, "Unauthorized: missing or invalid token.");
  const ok = roles.some((r) => ALLOWED_INV_ROLES.has(r));
  if (!ok) return deny(res, 403, "Forbidden: admin or inventory manager only.");
  return true;
}

/** Helper: is string a valid Mongo ObjectId? */
function isObjectId(id) {
  return mongoose.isValidObjectId(id);
}

// ✅ Create a new supplier
export const createSupplier = async (req, res) => {
  if (!requireInventoryAccess(req, res)) return;
  try {
    const supplier = new Supplier(req.body);
    await supplier.save();

    res.status(201).json({
      success: true,
      message: "Supplier created successfully",
      data: supplier,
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

// ✅ Get suppliers (filters: supplierId, search, min/max for balance & payments)
export const getSuppliers = async (req, res) => {
  if (!requireInventoryAccess(req, res)) return;
  try {
    const {
      supplierId,
      search,
      minBalance,
      maxBalance,
      minPayments,
      maxPayments,
      hasPendingOrder,
      minPendingCount,
      maxPendingCount,
    } = req.query;

    const filter = {};

    if (supplierId) filter.supplierId = supplierId;

    if (search) {
      const rx = { $regex: search, $options: "i" };
      filter.$or = [
        { supplierName: rx },
        { email: rx },
        { contactNo: rx },
        { address: rx },
        { description: rx },
      ];
    }

    if (minBalance != null || maxBalance != null) {
      filter.balance = {};
      if (minBalance != null) filter.balance.$gte = Number(minBalance);
      if (maxBalance != null) filter.balance.$lte = Number(maxBalance);
    }
    if (minPayments != null || maxPayments != null) {
      filter.payments = {};
      if (minPayments != null) filter.payments.$gte = Number(minPayments);
      if (maxPayments != null) filter.payments.$lte = Number(maxPayments);
    }

    if (hasPendingOrder != null) {
      const val = String(hasPendingOrder).toLowerCase();
      if (val === "true" || val === "false") {
        filter.hasPendingOrder = val === "true";
      }
    }
    if (minPendingCount != null || maxPendingCount != null) {
      filter.pendingOrderCount = {};
      if (minPendingCount != null) filter.pendingOrderCount.$gte = Number(minPendingCount);
      if (maxPendingCount != null) filter.pendingOrderCount.$lte = Number(maxPendingCount);
    }

    const suppliers = await Supplier.find(filter).sort({ supplierName: 1 });
    res.status(200).json({ success: true, data: suppliers });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ✅ Get single supplier by Mongo _id OR business supplierId
export const getSupplierById = async (req, res) => {
  if (!requireInventoryAccess(req, res)) return;
  try {
    const { id } = req.params;

    const supplier = isObjectId(id)
      ? await Supplier.findById(id)
      : await Supplier.findOne({ supplierId: id });

    if (!supplier) {
      return res.status(404).json({ success: false, message: "Supplier not found" });
    }

    res.status(200).json({ success: true, data: supplier });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ✅ Update supplier (by Mongo _id OR business supplierId)
export const updateSupplier = async (req, res) => {
  if (!requireInventoryAccess(req, res)) return;
  try {
    const { id } = req.params;
    const query = isObjectId(id) ? { _id: id } : { supplierId: id };

    const supplier = await Supplier.findOneAndUpdate(query, req.body, {
      new: true,
      runValidators: true,
    });

    if (!supplier) {
      return res.status(404).json({ success: false, message: "Supplier not found" });
    }

    res.status(200).json({
      success: true,
      message: "Supplier updated successfully",
      data: supplier,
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

// ✅ Delete supplier (by Mongo _id OR business supplierId)
export const deleteSupplier = async (req, res) => {
  if (!requireInventoryAccess(req, res)) return;
  try {
    const { id } = req.params;

    const supplier = isObjectId(id)
      ? await Supplier.findByIdAndDelete(id)
      : await Supplier.findOneAndDelete({ supplierId: id });

    if (!supplier) {
      return res.status(404).json({ success: false, message: "Supplier not found" });
    }

    res.status(200).json({ success: true, message: "Supplier deleted successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ---------- Optional focused endpoints ---------- */

// ✅ Set absolute balance
export const setSupplierBalance = async (req, res) => {
  if (!requireInventoryAccess(req, res)) return;
  try {
    const { id } = req.params;
    const { balance } = req.body;
    if (balance == null || !Number.isFinite(Number(balance))) {
      return res.status(400).json({ success: false, message: "Invalid balance" });
    }

    const query = isObjectId(id) ? { _id: id } : { supplierId: id };
    const supplier = await Supplier.findOne(query);
    if (!supplier) {
      return res.status(404).json({ success: false, message: "Supplier not found" });
    }

    supplier.balance = Number(balance);
    await supplier.save();

    res.status(200).json({
      success: true,
      message: "Balance updated successfully",
      data: supplier,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// ✅ Add a payment
export const addSupplierPayment = async (req, res) => {
  if (!requireInventoryAccess(req, res)) return;
  try {
    const { id } = req.params;
    const { amount } = req.body;

    if (amount == null || Number(amount) < 0) {
      return res.status(400).json({ success: false, message: "Invalid payment amount" });
    }

    const query = isObjectId(id) ? { _id: id } : { supplierId: id };
    const supplier = await Supplier.findOne(query);
    if (!supplier) {
      return res.status(404).json({ success: false, message: "Supplier not found" });
    }

    supplier.payments = Number(supplier.payments || 0) + Number(amount);
    // Optionally: also adjust balance:
    // supplier.balance = Number(supplier.balance || 0) - Number(amount);

    await supplier.save();

    res.status(200).json({
      success: true,
      message: "Payment recorded successfully",
      data: supplier,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/* ========== NEW: Pending-order & description helpers (now support embedded entries) ========== */

// ✅ Update supplier description
export const setSupplierDescription = async (req, res) => {
  if (!requireInventoryAccess(req, res)) return;
  try {
    const { id } = req.params;
    const { description } = req.body;

    const query = isObjectId(id) ? { _id: id } : { supplierId: id };
    const supplier = await Supplier.findOne(query);
    if (!supplier) {
      return res.status(404).json({ success: false, message: "Supplier not found" });
    }

    supplier.description = description ?? supplier.description;
    await supplier.save();

    res.status(200).json({
      success: true,
      message: "Description updated successfully",
      data: supplier,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// ✅ Toggle pending status + optional note
export const setPendingStatus = async (req, res) => {
  if (!requireInventoryAccess(req, res)) return;
  try {
    const { id } = req.params;
    const { hasPendingOrder, note } = req.body;

    if (hasPendingOrder == null) {
      return res.status(400).json({ success: false, message: "hasPendingOrder is required" });
    }

    const query = isObjectId(id) ? { _id: id } : { supplierId: id };
    const supplier = await Supplier.findOne(query);
    if (!supplier) {
      return res.status(404).json({ success: false, message: "Supplier not found" });
    }

    supplier.hasPendingOrder = Boolean(hasPendingOrder);
    if (note !== undefined) supplier.pendingOrderNote = String(note);

    // If turning off, clear both styles
    if (!supplier.hasPendingOrder) {
      supplier.pendingOrderIds = [];
      supplier.pendingOrders = [];
      supplier.pendingOrderCount = 0;
    }

    await supplier.save();

    res.status(200).json({
      success: true,
      message: "Pending status updated successfully",
      data: supplier,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * ✅ Add pending (supports either:
 *    - { entry: { ref, title?, amount?, eta?, note? } }  OR
 *    - { orderId, note? }  (legacy ObjectId linking)
 */
export const addPendingOrderId = async (req, res) => {
  if (!requireInventoryAccess(req, res)) return;
  try {
    const { id } = req.params;
    const { orderId, note, entry } = req.body;

    const query = isObjectId(id) ? { _id: id } : { supplierId: id };
    const supplier = await Supplier.findOne(query);
    if (!supplier) {
      return res.status(404).json({ success: false, message: "Supplier not found" });
    }

    // NEW: embedded entry mode
    if (entry && entry.ref) {
      supplier.pendingOrders.push({
        ref: String(entry.ref).trim(),
        title: entry.title ?? "",
        amount: entry.amount ?? undefined,
        eta: entry.eta ? new Date(entry.eta) : undefined,
        note: entry.note ?? (note ?? ""),
        createdBy: req?.user?.email || req?.user?.name || req?.staff?.email || "",
      });
      supplier.pendingOrderCount =
        (supplier.pendingOrderIds?.length || 0) + (supplier.pendingOrders?.length || 0);
      supplier.hasPendingOrder = supplier.pendingOrderCount > 0;

      await supplier.save();
      return res.status(200).json({
        success: true,
        message: "Pending order entry added",
        data: supplier,
      });
    }

    // Legacy: ObjectId mode
    if (!isObjectId(orderId)) {
      return res.status(400).json({ success: false, message: "Provide entry.ref or a valid orderId" });
    }

    supplier.pendingOrderIds = supplier.pendingOrderIds || [];
    if (!supplier.pendingOrderIds.some((oid) => String(oid) === String(orderId))) {
      supplier.pendingOrderIds.push(orderId);
    }
    if (note !== undefined) supplier.pendingOrderNote = String(note);

    supplier.pendingOrderCount =
      (supplier.pendingOrderIds?.length || 0) + (supplier.pendingOrders?.length || 0);
    supplier.hasPendingOrder = supplier.pendingOrderCount > 0;

    await supplier.save();

    res.status(200).json({
      success: true,
      message: "Pending order linked successfully",
      data: supplier,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// ✅ Remove pending (supports { entryId } or { orderId })
export const removePendingOrderId = async (req, res) => {
  if (!requireInventoryAccess(req, res)) return;
  try {
    const { id } = req.params;
    const { orderId, entryId } = req.body;

    const query = isObjectId(id) ? { _id: id } : { supplierId: id };
    const supplier = await Supplier.findOne(query);
    if (!supplier) {
      return res.status(404).json({ success: false, message: "Supplier not found" });
    }

    // Remove embedded entry
    if (entryId && isObjectId(entryId)) {
      supplier.pendingOrders = (supplier.pendingOrders || []).filter(
        (e) => String(e._id) !== String(entryId)
      );
      supplier.pendingOrderCount =
        (supplier.pendingOrderIds?.length || 0) + (supplier.pendingOrders?.length || 0);
      supplier.hasPendingOrder = supplier.pendingOrderCount > 0;

      await supplier.save();
      return res.status(200).json({
        success: true,
        message: "Pending entry removed",
        data: supplier,
      });
    }

    // Remove legacy ObjectId link
    if (!isObjectId(orderId)) {
      return res.status(400).json({ success: false, message: "Provide entryId or a valid orderId" });
    }

    supplier.pendingOrderIds = (supplier.pendingOrderIds || []).filter(
      (oid) => String(oid) !== String(orderId)
    );
    supplier.pendingOrderCount =
      (supplier.pendingOrderIds?.length || 0) + (supplier.pendingOrders?.length || 0);
    supplier.hasPendingOrder = supplier.pendingOrderCount > 0;

    await supplier.save();

    res.status(200).json({
      success: true,
      message: "Pending order unlinked successfully",
      data: supplier,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// ✅ Clear all (both arrays)
export const clearPendingOrders = async (req, res) => {
  if (!requireInventoryAccess(req, res)) return;
  try {
    const { id } = req.params;
    const { note } = req.body || {};

    const query = isObjectId(id) ? { _id: id } : { supplierId: id };
    const supplier = await Supplier.findOne(query);
    if (!supplier) {
      return res.status(404).json({ success: false, message: "Supplier not found" });
    }

    supplier.pendingOrderIds = [];
    supplier.pendingOrders = [];
    supplier.pendingOrderCount = 0;
    supplier.hasPendingOrder = false;
    if (note !== undefined) supplier.pendingOrderNote = String(note);

    await supplier.save();

    res.status(200).json({
      success: true,
      message: "All pending orders cleared",
      data: supplier,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// ✅ Sync meta (counts both)
export const syncPendingOrderMeta = async (req, res) => {
  if (!requireInventoryAccess(req, res)) return;
  try {
    const { id } = req.params;

    const query = isObjectId(id) ? { _id: id } : { supplierId: id };
    const supplier = await Supplier.findOne(query);
    if (!supplier) {
      return res.status(404).json({ success: false, message: "Supplier not found" });
    }

    supplier.pendingOrderIds = supplier.pendingOrderIds || [];
    supplier.pendingOrders = supplier.pendingOrders || [];
    supplier.pendingOrderCount = supplier.pendingOrderIds.length + supplier.pendingOrders.length;
    supplier.hasPendingOrder = supplier.pendingOrderCount > 0;

    await supplier.save();

    res.status(200).json({
      success: true,
      message: "Pending order metadata synchronized",
      data: supplier,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};
