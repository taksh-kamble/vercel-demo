import mongoose from "mongoose";

const certificateSchema = new mongoose.Schema({
  name: { type: String, required: true },
  seatNumber: { type: String, required: true },
  prn: { type: String, required: true },
  course: String,
  branch: String,
  year: String,
  sem: String,
  grandTotal: String,
  sgpi: String,
  status: String,
  statementNo: String,
  college: String,
  date: String,
});

const Certificate = mongoose.model("Certificate", certificateSchema);

export default Certificate;
