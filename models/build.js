import mongoose from "mongoose";
import { v4 as uuidv4 } from "uuid";

const buildSchema = new mongoose.Schema({
  buildId: { type: String, unique: true, default: () => uuidv4() }, // auto-generate UUID
  customerEmail: { type: String, required: true },

  cpu: {
    type: String,
    enum: [
      "", "Intel i9", "Intel i7", "Intel i5", "AMD Ryzen 9", "AMD Ryzen 7", "AMD Ryzen 5",
      "Intel Core i9-13900K", "Intel Core i7-13700K", "Intel Core i5-13600K",
      "AMD Ryzen 9 7950X", "AMD Ryzen 7 7800X3D", "AMD Ryzen 5 7600X"
    ],
  },

  motherboard: {
    type: String,
    enum: [
      "", "ASUS ROG Strix Z690", "MSI B550 Tomahawk", "Gigabyte X570 Aorus Elite",
      "ASUS TUF Gaming B650-PLUS", "Gigabyte B760M Aorus Elite", "ASRock Z790 Steel Legend"
    ],
  },

  ram: {
    type: String,
    enum: [
      "", "Corsair Vengeance 16GB", "G.Skill TridentZ 32GB", "Kingston Fury 16GB",
      "Corsair Vengeance DDR5 32GB", "G.Skill Ripjaws S5 32GB DDR5", "Teamgroup T-Force Vulcan 16GB"
    ],
  },

  gpu: {
    type: String,
    enum: [
      "", "NVIDIA RTX 4090", "NVIDIA RTX 4070", "AMD Radeon RX 7900XT", "AMD Radeon RX 6800",
      "NVIDIA RTX 4080", "NVIDIA RTX 4060 Ti", "NVIDIA RTX 3060",
      "AMD Radeon RX 7800XT", "AMD Radeon RX 6700XT"
    ],
  },

  case: {
    type: String,
    enum: [
      "", "NZXT H510", "Corsair iCUE 4000X", "Cooler Master MasterBox TD500",
      "Lian Li Lancool 216", "Fractal Design Meshify C", "Phanteks Eclipse P400A"
    ],
  },

  ssd: {
    type: String,
    enum: [
      "", "Samsung 980 Pro 1TB", "WD Black SN850X 1TB", "Crucial P5 Plus 1TB",
      "Samsung 990 Pro 2TB", "SK Hynix Platinum P41 1TB", "Crucial MX500 1TB SATA"
    ],
  },

  hdd: {
    type: String,
    enum: [
      "", "Seagate Barracuda 2TB", "WD Blue 2TB", "Toshiba X300 4TB",
      "Seagate IronWolf 4TB", "WD Black 6TB", "Seagate SkyHawk 8TB"
    ],
  },

  psu: {
    type: String,
    enum: [
      "", "Corsair RM850x", "EVGA SuperNOVA 750W", "Seasonic Focus GX-650W",
      "Corsair RM1000e", "be quiet! Pure Power 12 M 850W", "Cooler Master MWE Gold 650W"
    ],
  },

  fans: {
    type: String,
    enum: [
      "", "Noctua NF-A12", "Corsair LL120", "Cooler Master SickleFlow",
      "Lian Li Uni Fan SL120", "Arctic P12 PWM PST (5 Pack)", "be quiet! Silent Wings 4"
    ],
  },

  totalPrice: { type: Number, required: true },
  status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" }
}, { timestamps: true });

const Build = mongoose.model("Build", buildSchema);
export default Build;