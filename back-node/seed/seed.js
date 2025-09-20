import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import Certificate from "../models/Certificate.js";

dotenv.config();
await connectDB();

const sampleCertificates = [
  {
    name: "KAMBLE TAKSH PRAVIN (PRIYA)",
    seatNumber: "8106931",
    prn: "2023016402092007",
    course: "Bachelor of Engineering F.E. C-Scheme",
    branch: "Information Technology Engineering",
    year: "First Year",
    sem: "Sem I",
    grandTotal: "576/675",
    sgpi: "9.67",
    status: "Successful",
    statementNo: "627889",
    college: "Bharati Vidyapeeth College Of Engineering, CBD Belapur (17)",
    date: "13 Feb 2024",
  },
  {
    name: "AHER ATHARVA NANASAHEB (SUREKHA)",
    seatNumber: "8106910",
    prn: "2023016402096381",
    course: "Bachelor of Engineering",
    branch: "Information Technology Engineering",
    year: "First Year",
    sem: "I",
    grandTotal: "455/675",
    sgpi: "7.42",
    status: "Successful",
    statementNo: "628893",
    college: "Bharati Vidyapeeth College Of Engineering, CBD Belapur (17)",
    date: "13 Feb 2024",
  },
  {
    name: "HANDE PRATHMESH SAINATH (VIMAL)",
    seatNumber: "5211997",
    prn: "2023016402096601",
    course: "Bachelor of Engineering F.E. C-Scheme",
    branch: "Information Technology",
    year: "First Year",
    sem: "I",
    grandTotal: "384/675",
    sgpi: "5.89",
    status: "Successful",
    statementNo: "959549",
    college: "Bharati Vidyapeeth College Of Engineering, CBD Belapur (17)",
    date: "18 Jul 2024",
  },
];

const seedData = async () => {
  try {
    await Certificate.deleteMany();
    await Certificate.insertMany(sampleCertificates);
    console.log("✅ Sample data inserted!");
    process.exit();
  } catch (error) {
    console.error("❌ Error seeding data:", error);
    process.exit(1);
  }
};

seedData();
