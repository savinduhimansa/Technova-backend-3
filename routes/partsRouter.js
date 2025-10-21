import express from "express";
const router = express.Router();

// Parts must exactly match Build model enums
const parts = {
  cpu: [
    { name: "Intel i9", price: 600 },
    { name: "Intel i7", price: 450 },
    { name: "Intel i5", price: 300 },
    { name: "AMD Ryzen 9", price: 550 },
    { name: "AMD Ryzen 7", price: 400 },
    { name: "AMD Ryzen 5", price: 280 },
    // New additions
    { name: "Intel Core i9-13900K", price: 580 },
    { name: "Intel Core i7-13700K", price: 410 },
    { name: "Intel Core i5-13600K", price: 320 },
    { name: "AMD Ryzen 9 7950X", price: 550 },
    { name: "AMD Ryzen 7 7800X3D", price: 450 },
    { name: "AMD Ryzen 5 7600X", price: 250 },
  ],
  motherboard: [
    { name: "ASUS ROG Strix Z690", price: 350 },
    { name: "MSI B550 Tomahawk", price: 200 },
    { name: "Gigabyte X570 Aorus Elite", price: 220 },
    // New additions
    { name: "ASUS TUF Gaming B650-PLUS", price: 230 },
    { name: "Gigabyte B760M Aorus Elite", price: 180 },
    { name: "ASRock Z790 Steel Legend", price: 290 },
  ],
  ram: [
    { name: "Corsair Vengeance 16GB", price: 80 },
    { name: "G.Skill TridentZ 32GB", price: 150 },
    { name: "Kingston Fury 16GB", price: 75 },
    // New additions
    { name: "Corsair Vengeance DDR5 32GB", price: 110 },
    { name: "G.Skill Ripjaws S5 32GB DDR5", price: 100 },
    { name: "Teamgroup T-Force Vulcan 16GB", price: 65 },
  ],
  gpu: [
    { name: "NVIDIA RTX 4090", price: 1600 },
    { name: "NVIDIA RTX 4070", price: 700 },
    { name: "AMD Radeon RX 7900XT", price: 900 },
    { name: "AMD Radeon RX 6800", price: 600 },
    // New additions
    { name: "NVIDIA RTX 4080", price: 1200 },
    { name: "NVIDIA RTX 4060 Ti", price: 400 },
    { name: "NVIDIA RTX 3060", price: 350 },
    { name: "AMD Radeon RX 7800XT", price: 500 },
    { name: "AMD Radeon RX 6700XT", price: 380 },
  ],
  case: [
    { name: "NZXT H510", price: 80 },
    { name: "Corsair iCUE 4000X", price: 120 },
    { name: "Cooler Master MasterBox TD500", price: 110 },
    // New additions
    { name: "Lian Li Lancool 216", price: 100 },
    { name: "Fractal Design Meshify C", price: 95 },
    { name: "Phanteks Eclipse P400A", price: 90 },
  ],
  ssd: [
    { name: "Samsung 980 Pro 1TB", price: 130 },
    { name: "WD Black SN850X 1TB", price: 140 },
    { name: "Crucial P5 Plus 1TB", price: 110 },
    // New additions
    { name: "Samsung 990 Pro 2TB", price: 170 },
    { name: "SK Hynix Platinum P41 1TB", price: 105 },
    { name: "Crucial MX500 1TB SATA", price: 60 },
  ],
  hdd: [
    { name: "Seagate Barracuda 2TB", price: 50 },
    { name: "WD Blue 2TB", price: 55 },
    { name: "Toshiba X300 4TB", price: 100 },
    // New additions
    { name: "Seagate IronWolf 4TB", price: 110 },
    { name: "WD Black 6TB", price: 180 },
    { name: "Seagate SkyHawk 8TB", price: 220 },
  ],
  psu: [
    { name: "Corsair RM850x", price: 130 },
    { name: "EVGA SuperNOVA 750W", price: 120 },
    { name: "Seasonic Focus GX-650W", price: 100 },
    // New additions
    { name: "Corsair RM1000e", price: 180 },
    { name: "be quiet! Pure Power 12 M 850W", price: 140 },
    { name: "Cooler Master MWE Gold 650W", price: 90 },
  ],
  fans: [
    { name: "Noctua NF-A12", price: 30 },
    { name: "Corsair LL120", price: 35 },
    { name: "Cooler Master SickleFlow", price: 25 },
    // New additions
    { name: "Lian Li Uni Fan SL120", price: 30 },
    { name: "Arctic P12 PWM PST (5 Pack)", price: 40 },
    { name: "be quiet! Silent Wings 4", price: 25 },
  ],
};

// GET /api/parts
router.get("/", (req, res) => {
  res.json(parts);
});

export default router;