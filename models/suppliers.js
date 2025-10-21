// models/suppliers.js
import mongoose from "mongoose";

// NEW: lightweight pending entry (embedded)
const pendingOrderEntrySchema = new mongoose.Schema(
  {
    ref: { type: String, trim: true, required: true }, // e.g., "HP-1556"
    title: { type: String, trim: true },               // e.g., "HP toner batch"
    amount: { type: Number, min: 0 },
    eta: { type: Date },
    note: { type: String, trim: true, maxlength: 500 },
    createdBy: { type: String, trim: true },           // optional: who added
  },
  { _id: true, timestamps: { createdAt: true, updatedAt: false } }
);

const supplierSchema = new mongoose.Schema(
  {
    supplierId: { type: String, required: true, unique: true, trim: true },
    supplierName: { type: String, required: true, trim: true },
    contactNo: { type: String, required: false, trim: true },
    email: {
      type: String,
      required: false,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, "Please provide a valid email address"],
    },
    address: { type: String, required: false, trim: true },
    payments: { type: Number, required: true, default: 0, min: 0 },
    balance: { type: Number, required: true, default: 0 },

    // --- ADDED: what this supplier sells; simple admin-editable summary
    description: {
      type: String,
      required: false,
      trim: true,
      maxlength: 1000,
    },

    // --- ADDED: pending order tracking (admin can toggle/update)
    hasPendingOrder: {
      type: Boolean,
      default: false,
      index: true,
    },

    // Optional linkage to actual Order docs (if your app wants to reference them)
    pendingOrderIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "orders",
      },
    ],

    // Optional denormalized count for quick display
    pendingOrderCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Optional note
    pendingOrderNote: {
      type: String,
      trim: true,
      maxlength: 500,
    },

    // NEW: embedded entries for manual “pending orders” (human-friendly)
    pendingOrders: {
      type: [pendingOrderEntrySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// Optional: helpful text index for quick search in admin UI
supplierSchema.index({ supplierName: "text", description: "text" });

const Supplier = mongoose.model("suppliers", supplierSchema);
export default Supplier;
