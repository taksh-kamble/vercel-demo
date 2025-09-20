import Certificate from "../models/Certificate.js";

// @desc Verify certificate record
// @route POST /api/certificates/verify
// @access Public
export const verifyCertificate = async (req, res) => {
  try {
    const { name, seatNumber, prn } = req.body;

    if (!name && !seatNumber && !prn) {
      return res.status(400).json({ error: "Provide at least one field to verify" });
    }

    const query = {};
    if (name) query.name = name;
    if (seatNumber) query.seatNumber = seatNumber;
    if (prn) query.prn = prn;

    const record = await Certificate.findOne(query);

    if (!record) {
      return res.status(404).json({ valid: false, message: "Record not found" });
    }

    return res.json({ valid: true, data: record });
  } catch (err) {
    console.error("Verification error:", err);
    res.status(500).json({ error: "Server error" });
  }
};
