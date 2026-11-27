# Kontrak Lock Approval Penerimaan: Yii2

## Tujuan

Setelah SPV Operational menyetujui `approval_penerimaan_order` untuk brand MP di Main-ERP, Yii2 mengunci seluruh perubahan manual data order. Lock tidak mengubah `id_status`, stage, atau proses produksi.

Mulai migration `058`, order MP baru yang diterima pada status penerimaan (`id_status` 9) langsung menunggu approval SPV Operational. Lock dikirim hanya setelah approval tersebut berhasil dan stage maju ke `racik_bahan`.

## Terima lock dari Main-ERP

Tambahkan endpoint Yii2 `POST /api/order-lock/spv-approval` dengan header `X-API-Key` yang sama seperti endpoint `POST /api/order-sync/webhook`.

```json
{
  "event": "spv_cs_approved_lock",
  "order_id": 123,
  "kode_order": "MPM09265377",
  "approved_at": "2026-10-07T07:30:00.000Z"
}
```

Validasi bahwa `order_id` dan `kode_order` menunjuk order yang sama. Endpoint harus idempoten: penerimaan ulang untuk order yang telah locked tetap sukses dan tidak boleh mengubah `approved_at` awal.

Untuk kompatibilitas, payload event dan field `spv_cs_approved_at` tidak berubah. Nilainya sekarang menandai approval penerimaan oleh SPV Operational; tampilkan informasi bahwa order telah disetujui dan seluruh form/tombol edit dinonaktifkan.

## Guard server Yii2

Saat `spv_cs_approved_at` terisi, seluruh endpoint/controller mutasi manual harus menolak perubahan, termasuk detail order, catatan, harga/appraisal, pembayaran, DP, dan perubahan status dari dashboard Yii2.

Endpoint `POST /api/order-sync/webhook` yang hanya menerima integrasi Main-ERP tetap diizinkan memperbarui `id_status` atau data tracking. Batasi payload dan controller endpoint tersebut agar tidak dapat mengubah harga, pembayaran, alamat, maupun detail order.

Tidak ada bypass admin umum dan tidak ada perubahan stage baru. Membuka kembali order approved memerlukan event unlock khusus dari Main-ERP.
