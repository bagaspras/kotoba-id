# Data Sources & Licenses

Dokumen ini menjelaskan sumber data pihak ketiga yang digunakan
dalam aplikasi Kotoba ID.

## 1. JIDict — Japanese-Indonesian Dictionary

- Project: JIDict — Japanese-Indonesian Dictionary for Yomitan
- Repository: https://github.com/philiaspaceai/JIDict-yomitan
- Copyright: Utawnyan (Founder) & Demonkzz (Contributor)
- License: Creative Commons Attribution-NonCommercial 4.0 International (CC BY-NC 4.0)
- License URL: https://creativecommons.org/licenses/by-nc/4.0/
- Source revision used for reference: b8331f6918e50a1724d4a4bc55e1556af79b7ff6
- Source revision date: 2026-10-10

Kotoba ID menggunakan data kamus JIDict sebagai salah satu sumber
kosakata bahasa Jepang dan informasi kebahasaannya.

Data tersebut diolah dan disesuaikan untuk kebutuhan aplikasi,
termasuk proses impor ke SQLite dan penyesuaian struktur database.

Perubahan dan pengolahan data dilakukan oleh proyek Kotoba ID.
Hak cipta atas materi sumber tetap berada pada pemegang haknya.

Penggunaan dan distribusi data JIDict wajib mengikuti ketentuan
CC BY-NC 4.0, termasuk atribusi, tautan lisensi, pemberitahuan
perubahan, dan pembatasan penggunaan nonkomersial.

### Attribution

JIDict — Japanese-Indonesian Dictionary for Yomitan  
Created by Utawnyan (Founder) and Demonkzz (Contributor).  
Source: https://github.com/philiaspaceai/JIDict-yomitan  
Licensed under CC BY-NC 4.0.

Modifications: Data diimpor, disusun ulang ke dalam database SQLite,
dan disesuaikan untuk kebutuhan aplikasi Kotoba ID.

Kotoba ID tidak berafiliasi dengan, tidak disponsori oleh, dan tidak
mendapatkan dukungan resmi dari pembuat JIDict.

## 2. JLPT Vocabulary Data

Kotoba ID juga memiliki data kosakata berdasarkan tingkat JLPT,
termasuk N4 dan N5.

Sumber asli, pembuat, versi, dan ketentuan lisensi untuk data JLPT
ini masih perlu diverifikasi secara terpisah.

Informasi sumber dan lisensi akan diperbarui setelah proses
penelusuran sumber data selesai.

## 3. Kotoba ID Data Processing

Pengolahan yang dilakukan dalam proyek ini meliputi:

- Mengimpor data kosakata ke database SQLite.
- Menyesuaikan struktur database untuk aplikasi offline.
- Mengelompokkan kosakata berdasarkan tingkat JLPT.
- Mengolah informasi romaji.
- Memetakan informasi kelas kata (part of speech).
- Menyesuaikan data agar dapat digunakan oleh aplikasi Kotoba ID.

Pengolahan tersebut tidak menghapus hak cipta maupun kewajiban
lisensi dari sumber data pihak ketiga.

## 4. License Scope

Lisensi CC BY-NC 4.0 yang disebutkan dalam dokumen ini berlaku
untuk materi JIDict yang digunakan dalam proyek, bukan otomatis
untuk seluruh kode sumber aplikasi Kotoba ID.

Kode aplikasi, desain antarmuka, dan komponen buatan Kotoba ID
merupakan bagian yang terpisah dari lisensi dataset pihak ketiga.

Distribusi aplikasi yang menyertakan data JIDict tetap harus
memenuhi ketentuan lisensi data tersebut.

EOF