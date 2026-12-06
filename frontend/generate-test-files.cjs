// Run this script to generate sample test Excel files
// Usage: node generate-test-files.js

const XLSX = require('xlsx');

// ============================================
// File 1: Data Presensi
// ============================================
const dataPresensi = [
  { 'ID Karyawan': 'K001', 'Total Jam Kerja': 160 },
  { 'ID Karyawan': 'K002', 'Total Jam Kerja': 175 },
  { 'ID Karyawan': 'K003', 'Total Jam Kerja': 150 },
  { 'ID Karyawan': 'K004', 'Total Jam Kerja': 180 },
  { 'ID Karyawan': 'K005', 'Total Jam Kerja': 120 },
  { 'ID Karyawan': 'K006', 'Total Jam Kerja': 168 },
  { 'ID Karyawan': 'K007', 'Total Jam Kerja': 190 },
  { 'ID Karyawan': 'K008', 'Total Jam Kerja': 140 },
];

const wsPresensi = XLSX.utils.json_to_sheet(dataPresensi);
const wbPresensi = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wbPresensi, wsPresensi, 'Presensi');
XLSX.writeFile(wbPresensi, 'test_presensi.xlsx');
console.log('✅ test_presensi.xlsx generated');

// ============================================
// File 2: Master Gaji
// ============================================
const dataGaji = [
  { 'ID Karyawan': 'K001', 'Nama': 'Budi Santoso', 'Gaji per Jam': 50000 },
  { 'ID Karyawan': 'K002', 'Nama': 'Siti Rahayu', 'Gaji per Jam': 55000 },
  { 'ID Karyawan': 'K003', 'Nama': 'Andi Wijaya', 'Gaji per Jam': 45000 },
  { 'ID Karyawan': 'K004', 'Nama': 'Dewi Lestari', 'Gaji per Jam': 60000 },
  { 'ID Karyawan': 'K005', 'Nama': 'Rudi Hermawan', 'Gaji per Jam': 52000 },
  { 'ID Karyawan': 'K006', 'Nama': 'Maya Sari', 'Gaji per Jam': 48000 },
  { 'ID Karyawan': 'K007', 'Nama': 'Agus Prasetyo', 'Gaji per Jam': 65000 },
  { 'ID Karyawan': 'K009', 'Nama': 'Rina Susanti', 'Gaji per Jam': 47000 },
];

const wsGaji = XLSX.utils.json_to_sheet(dataGaji);
const wbGaji = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wbGaji, wsGaji, 'Master Gaji');
XLSX.writeFile(wbGaji, 'test_master_gaji.xlsx');
console.log('✅ test_master_gaji.xlsx generated');

console.log('\n📝 Note: K008 is in Presensi but NOT in Master Gaji (will show "Tidak ditemukan")');
console.log('📝 Note: K009 is in Master Gaji but NOT in Presensi (will be ignored)');
