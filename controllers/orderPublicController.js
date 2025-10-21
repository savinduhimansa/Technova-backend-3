// controllers/orderPublicController.js
import Order from "../models/Order.js";
import Product from "../models/product.js";

/** Create order (customer must be logged in) — starts as Pending */
export const createPublicOrder = async (req, res, next) => {
  try {
    if (!req.user) return res.status(401).json({ message: "Login required" });

    const { customerName, phoneNumber, address, products, discount = 0 } = req.body;

    if (!customerName || !phoneNumber || !address)
      return res.status(400).json({ message: "Missing customer fields" });

    if (!Array.isArray(products) || !products.length)
      return res.status(400).json({ message: "No products provided" });

    const orderProducts = [];

    // stock check + reserve (decrement)
    for (const item of products) {
      if (!item.productId || !item.quantity)
        return res.status(400).json({ message: "Each product needs productId & quantity" });

      const prod = await Product.findOne({ productId: item.productId });
      if (!prod) return res.status(404).json({ message: `Product ${item.productId} not found` });
      if (prod.stock < item.quantity)
        return res.status(400).json({ message: `Not enough stock for ${prod.name}` });

      prod.stock -= item.quantity;
      await prod.save();

      orderProducts.push({
        product: prod._id,
        productId: prod.productId,
        quantity: item.quantity,
        unitPrice: prod.price
      });
    }

    // sequential orderID
    const last = await Order.findOne().sort({ createdAt: -1 });
    let newOrderID = "OD-001";
    if (last?.orderID) {
      const n = parseInt(String(last.orderID).split("-")[1]) || 0;
      newOrderID = `OD-${String(n + 1).padStart(3, "0")}`;
    }

    const order = await Order.create({
      orderID: newOrderID,
      user: req.user.id,
      customerName, phoneNumber, address,
      products: orderProducts,
      discount,
      paymentMethod: "Card",
      paymentStatus: "Pending",
      status: "Pending"
    });

    res.status(201).json(order);
  } catch (e) { next(e); }
};

/** List my orders (must be logged in) */
export const getMyPublicOrders = async (req, res, next) => {
  try {
    if (!req.user) return res.status(401).json({ message: "Login required" });

    const orders = await Order.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .populate("products.product", "name price images");

    res.json(orders);
  } catch (e) { next(e); }
};

/** Cancel my order (only if Pending & payment Pending) + restock */
export const cancelMyPublicOrder = async (req, res, next) => {
  try {
    if (!req.user) return res.status(401).json({ message: "Login required" });
    const { id } = req.params;

    const order = await Order.findOne({ _id: id, user: req.user.id });
    if (!order) return res.status(404).json({ message: "Order not found" });

    if (order.status !== "Pending" || order.paymentStatus !== "Pending") {
      return res.status(400).json({ message: "Order cannot be cancelled" });
    }

    // restock
    for (const line of order.products) {
      await Product.updateOne(
        { _id: line.product },
        { $inc: { stock: line.quantity } }
      );
    }

    order.status = "Cancelled";
    await order.save();

    res.json({ success: true, message: "Order cancelled", order });
  } catch (e) { next(e); }
};

/** Update my order (only while Pending & payment Pending)
 *  Accept items by NAME (preferred) or productId (legacy).
 *  Replaces the whole items list safely (with rollback).
 */
// controllers/orderPublicController.js (ADD THIS NEW HANDLER)
export const updateMyPublicOrder = async (req, res, next) => {
  try {
    if (!req.user) return res.status(401).json({ message: "Login required" });

    const { id } = req.params;
    const { customerName, phoneNumber, address, products } = req.body;

    // find order that belongs to this user
    const order = await Order.findOne({ _id: id, user: req.user.id });
    if (!order) return res.status(404).json({ message: "Order not found" });

    // only allow edits if order + payment are both Pending
    if (order.status !== "Pending" || order.paymentStatus !== "Pending") {
      return res.status(400).json({ message: "Only pending orders with pending payment can be edited" });
    }

    // allow customer to update contact/shipping info (optional)
    if (typeof customerName === "string") order.customerName = customerName;
    if (typeof phoneNumber === "string") order.phoneNumber = phoneNumber;
    if (typeof address === "string") order.address = address;

    // If products are supplied, rebuild lines from product names + adjust stock deltas
    if (Array.isArray(products)) {
      // Build current qty map (by product ObjectId)
      const currentMap = new Map(); // key: product _id (string), val: { qty, productId }
      for (const line of order.products) {
        currentMap.set(String(line.product), { qty: Number(line.quantity || 0), productId: line.productId });
      }

      // Resolve new lines by NAME
      const newLines = [];
      const newMapByOid = new Map(); // _id -> qty
      const newMapByPid = new Map(); // productId -> qty (for convenience)

      for (const item of products) {
        const name = String(item?.productName || "").trim();
        const qty = Math.max(1, Number(item?.quantity || 1));
        if (!name) return res.status(400).json({ message: "Each item must include productName" });

        const prod = await Product.findOne({ name });
        if (!prod) return res.status(404).json({ message: `Product not found: ${name}` });

        // accumulate same product if duplicated in payload
        const oidK = String(prod._id);
        newMapByOid.set(oidK, (newMapByOid.get(oidK) || 0) + qty);
        newMapByPid.set(prod.productId, (newMapByPid.get(prod.productId) || 0) + qty);

        // snapshot line (price frozen to current product price)
        newLines.push({
          product: prod._id,
          productId: prod.productId,
          quantity: qty,
          unitPrice: prod.price,
        });
      }

      // Compute stock deltas (new - old)
      // 1) restock for reductions/removals
      for (const [oid, oldInfo] of currentMap.entries()) {
        const newQty = newMapByOid.get(oid) || 0;
        const delta = newQty - oldInfo.qty;
        if (delta < 0) {
          // quantity decreased -> restock (-delta)
          await Product.updateOne({ _id: oid }, { $inc: { stock: -delta } });
        }
      }

      // 2) reserve for increases/new additions (check stock first)
      for (const [oid, newQty] of newMapByOid.entries()) {
        const oldQty = currentMap.get(oid)?.qty || 0;
        const delta = newQty - oldQty;
        if (delta > 0) {
          const prod = await Product.findById(oid);
          if (!prod) return res.status(404).json({ message: "Product missing during update" });
          if (prod.stock < delta) {
            return res.status(400).json({ message: `Not enough stock for ${prod.name}` });
          }
          prod.stock -= delta;
          await prod.save();
        }
      }

      // finally swap lines
      order.products = newLines;
    }

    await order.save(); // pre-save will recompute total
    res.json(order);
  } catch (e) { next(e); }
};
