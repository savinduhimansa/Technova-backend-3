// controllers/buildController.js
import Build from "../models/build.js";

// Price mapping
const prices = {
  cpu: { 
    "Intel i9": 600, "Intel i7": 450, "Intel i5": 300, 
    "AMD Ryzen 9": 550, "AMD Ryzen 7": 400, "AMD Ryzen 5": 280,
    // New additions
    "Intel Core i9-13900K": 580, "Intel Core i7-13700K": 410, "Intel Core i5-13600K": 320,
    "AMD Ryzen 9 7950X": 550, "AMD Ryzen 7 7800X3D": 450, "AMD Ryzen 5 7600X": 250
  },
  motherboard: { 
    "ASUS ROG Strix Z690": 350, "MSI B550 Tomahawk": 200, "Gigabyte X570 Aorus Elite": 220,
    // New additions
    "ASUS TUF Gaming B650-PLUS": 230, "Gigabyte B760M Aorus Elite": 180, "ASRock Z790 Steel Legend": 290
  },
  ram: { 
    "Corsair Vengeance 16GB": 80, "G.Skill TridentZ 32GB": 150, "Kingston Fury 16GB": 75,
    // New additions
    "Corsair Vengeance DDR5 32GB": 110, "G.Skill Ripjaws S5 32GB DDR5": 100, "Teamgroup T-Force Vulcan 16GB": 65
  },
  gpu: { 
    "NVIDIA RTX 4090": 1600, "NVIDIA RTX 4070": 700, "AMD Radeon RX 7900XT": 900, "AMD Radeon RX 6800": 600,
    // New additions
    "NVIDIA RTX 4080": 1200, "NVIDIA RTX 4060 Ti": 400, "NVIDIA RTX 3060": 350,
    "AMD Radeon RX 7800XT": 500, "AMD Radeon RX 6700XT": 380
  },
  case: { 
    "NZXT H510": 80, "Corsair iCUE 4000X": 120, "Cooler Master MasterBox TD500": 110,
    // New additions
    "Lian Li Lancool 216": 100, "Fractal Design Meshify C": 95, "Phanteks Eclipse P400A": 90
  },
  ssd: { 
    "Samsung 980 Pro 1TB": 130, "WD Black SN850X 1TB": 140, "Crucial P5 Plus 1TB": 110,
    // New additions
    "Samsung 990 Pro 2TB": 170, "SK Hynix Platinum P41 1TB": 105, "Crucial MX500 1TB SATA": 60
  },
  hdd: { 
    "Seagate Barracuda 2TB": 50, "WD Blue 2TB": 55, "Toshiba X300 4TB": 100,
    // New additions
    "Seagate IronWolf 4TB": 110, "WD Black 6TB": 180, "Seagate SkyHawk 8TB": 220
  },
  psu: { 
    "Corsair RM850x": 130, "EVGA SuperNOVA 750W": 120, "Seasonic Focus GX-650W": 100,
    // New additions
    "Corsair RM1000e": 180, "be quiet! Pure Power 12 M 850W": 140, "Cooler Master MWE Gold 650W": 90
  },
  fans: { 
    "Noctua NF-A12": 30, "Corsair LL120": 35, "Cooler Master SickleFlow": 25,
    // New additions
    "Lian Li Uni Fan SL120": 30, "Arctic P12 PWM PST (5 Pack)": 40, "be quiet! Silent Wings 4": 25
  }
};

// Helper: calculate total price
const calculateTotal = (data) => {
  let total = 0;
  for (let key of Object.keys(prices)) {
    if (data[key]) total += prices[key][data[key]] || 0;
  }
  return total;
};

// ----------------- CUSTOMER -----------------

export const createBuild = async (req, res) => {
  try {
    const data = req.body;
    const totalPrice = calculateTotal(data);

    const build = new Build({
      ...data,
      totalPrice,
      customerEmail: req.user?.email || req.body.customerEmail
    });

    await build.save();
    res.status(201).json(build);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

export const getMyBuilds = async (req, res) => {
  try {
    const email = req.user?.email || req.query.email;
    if (!email) return res.status(400).json({ message: "Customer email required" });

    const builds = await Build.find({ customerEmail: email }).sort({ createdAt: -1 });
    res.json(builds);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

export const updateBuild = async (req, res) => {
  try {
    const build = await Build.findById(req.params.id);
    if (!build) return res.status(404).json({ message: "Build not found" });

    // remove ownership/status validation
    Object.assign(build, req.body);
    build.totalPrice = calculateTotal(build.toObject());
    await build.save();
    res.json(build);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

export const deleteBuild = async (req, res) => {
  try {
    const build = await Build.findById(req.params.id);
    if (!build) return res.status(404).json({ message: "Build not found" });

    // remove ownership/status validation
    await build.deleteOne();
    res.json({ message: "Build deleted" });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};



// ----------------- ADMIN -----------------

export const getAllBuilds = async (req, res) => {
  try {
    const builds = await Build.find().sort({ createdAt: -1 });
    res.json(builds);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

export const updateBuildStatus = async (req, res) => {
  try {
    const build = await Build.findById(req.params.id);
    if (!build) return res.status(404).json({ message: "Build not found" });

    const { status } = req.body;
    if (!["approved", "rejected"].includes(status)) return res.status(400).json({ message: "Invalid status" });

    build.status = status;
    await build.save();
    res.json(build);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};
