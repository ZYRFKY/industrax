import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type Language = 'en' | 'id'

const STORAGE_KEY = 'industrax.language'

const ID_TRANSLATIONS: Record<string, string> = {
  'Change language': 'Ubah bahasa',
  Language: 'Bahasa',
  English: 'English',
  'Bahasa Indonesia': 'Bahasa Indonesia',
  Platform: 'Platform',
  'Sensor integrity': 'Integritas sensor',
  'Safety model': 'Model keselamatan',
  'Demo mode': 'Mode demo',
  Security: 'Keamanan',
  'Sign in': 'Masuk',
  'Start workspace': 'Mulai workspace',
  'Create organization': 'Buat organisasi',
  'Enter demo workspace': 'Masuk workspace demo',
  'Explore the platform': 'Jelajahi platform',
  'Open simulator': 'Buka simulator',
  'Reset password': 'Atur ulang kata sandi',
  Operations: 'Operasional',
  Overview: 'Ringkasan',
  'Live Monitoring': 'Pemantauan Langsung',
  Assets: 'Aset',
  'Device Management': 'Manajemen Perangkat',
  'Facility Management': 'Manajemen Fasilitas',
  Safety: 'Keselamatan',
  'Alert Center': 'Pusat Alert',
  'Event History': 'Riwayat Peristiwa',
  Intelligence: 'Intelijen',
  Analytics: 'Analitik',
  'Analytics & Reports': 'Analitik & Laporan',
  Reports: 'Laporan',
  Administration: 'Administrasi',
  Team: 'Tim',
  Settings: 'Pengaturan',
  Notifications: 'Notifikasi',
  'Demo Simulator': 'Simulator Demo',
  Account: 'Akun',
  'User Profile': 'Profil Pengguna',
  'Application Settings': 'Pengaturan Aplikasi',
  'Notification Settings': 'Pengaturan Notifikasi',
  'Device Detail': 'Detail Perangkat',
  'Facility Detail': 'Detail Fasilitas',
  'Incident Detail': 'Detail Insiden',
  'Close navigation': 'Tutup navigasi',
  'Open navigation': 'Buka navigasi',
  Collapse: 'Ciutkan',
  Expand: 'Perluas',
  Simulating: 'Mensimulasikan',
  Paused: 'Dijeda',
  'Live mode': 'Mode live',
  Disconnected: 'Terputus',
  'Demo data': 'Data demo',
  Hardware: 'Perangkat keras',
  Safe: 'Aman',
  Warning: 'Peringatan',
  Danger: 'Bahaya',
  'No data': 'Tidak ada data',
  Online: 'Online',
  Degraded: 'Menurun',
  Offline: 'Offline',
  Info: 'Info',
  Critical: 'Kritis',
  New: 'Baru',
  Acknowledged: 'Diakui',
  Resolved: 'Selesai',
  Calibrated: 'Terkalibrasi',
  Uncalibrated: 'Belum terkalibrasi',
  'Remote operations': 'Operasi jarak jauh',
  Command: 'Perintah',
  Value: 'Nilai',
  'Confirmation required': 'Perlu konfirmasi',
  'Command history': 'Riwayat perintah',
  'Loading commands…': 'Memuat perintah…',
  'Loading lifecycle…': 'Memuat siklus hidup…',
  'No lifecycle events recorded yet.': 'Belum ada peristiwa siklus hidup.',
  'Work email': 'Email kerja',
  Password: 'Kata sandi',
  'Forgot password?': 'Lupa kata sandi?',
  'Keep me signed in on this device': 'Tetap masuk di perangkat ini',
  'Signing in…': 'Sedang masuk…',
  'Demo access': 'Akses demo',
  Use: 'Gunakan',
  'Sign-in failed': 'Gagal masuk',
  'Unable to sign in.': 'Tidak dapat masuk.',
  'Sign in to your workspace': 'Masuk ke workspace Anda',
  'Access live monitoring, alert response and device operations for your organization.':
    'Akses pemantauan langsung, respons alert, dan operasi perangkat organisasi Anda.',
  'New to INDUSTRAX?': 'Baru menggunakan INDUSTRAX?',
  'Create an organization': 'Buat organisasi',
  'Request received': 'Permintaan diterima',
  'Credentials changed': 'Kredensial diubah',
  'Continue to sign in': 'Lanjutkan masuk',
  'Go to sign in': 'Kembali ke halaman masuk',
  'Check your inbox': 'Periksa kotak masuk Anda',
  'Verification complete': 'Verifikasi selesai',
  'Create a new workspace': 'Buat workspace baru',
  Detected: 'Terdeteksi',
  'Reading at detection': 'Pembacaan saat terdeteksi',
  Threshold: 'Ambang batas',
  'Resolve alert': 'Selesaikan alert',
  Acknowledge: 'Akui',
  Cancel: 'Batal',
  'Verification and resolution note': 'Catatan verifikasi dan penyelesaian',
  'Acknowledgment note (optional)': 'Catatan pengakuan (opsional)',
  'Record what was verified and why the condition is considered resolved.':
    'Catat apa yang telah diverifikasi dan alasan kondisi dianggap selesai.',
  'Record calibration': 'Catat kalibrasi',
  'Invite team member': 'Undang anggota tim',
  'Safety and acceptable use': 'Keselamatan dan penggunaan yang dapat diterima',
  'Device': 'Perangkat',
  Facility: 'Fasilitas',
  Connection: 'Koneksi',
  'Last heartbeat': 'Heartbeat terakhir',
  'Raw ADC': 'ADC mentah',
  'Gas state': 'Status gas',
  Heartbeat: 'Heartbeat',
  'Loading device…': 'Memuat perangkat…',
  'Loading facility…': 'Memuat fasilitas…',
  'Loading incident…': 'Memuat insiden…',
  'Loading organization settings…': 'Memuat pengaturan organisasi…',
  'Loading notification preferences…': 'Memuat preferensi notifikasi…',
  'No open alerts for this device.': 'Tidak ada alert terbuka untuk perangkat ini.',
  'No active alerts in this facility': 'Tidak ada alert aktif di fasilitas ini',
  'No heartbeats recorded.': 'Belum ada heartbeat.',
  'No devices match the current filters.': 'Tidak ada perangkat yang sesuai filter saat ini.',
  'Select a device card to inspect it.': 'Pilih kartu perangkat untuk memeriksanya.',
  'All facilities': 'Semua fasilitas',
  'All devices': 'Semua perangkat',
  'Any severity': 'Semua tingkat keparahan',
  'Any type': 'Semua tipe',
  'Any status': 'Semua status',
  'Any calibration': 'Semua status kalibrasi',
  'Newest first': 'Terbaru dahulu',
  'All event types': 'Semua tipe peristiwa',
  'Last 24 hours': '24 jam terakhir',
  'Last 7 days': '7 hari terakhir',
  'Last 30 days': '30 hari terakhir',
  'Last year': 'Tahun terakhir',
  'Analysis scope': 'Cakupan analisis',
  'Gas reading trend': 'Tren pembacaan gas',
  'Daily averages': 'Rata-rata harian',
  'Weekly comparison': 'Perbandingan mingguan',
  'Alert frequency': 'Frekuensi alert',
  'Incident distribution': 'Distribusi insiden',
  'Facility safety statistics': 'Statistik keselamatan fasilitas',
  'Register device': 'Daftarkan perangkat',
  'Personal details': 'Detail pribadi',
  'Access and security': 'Akses dan keamanan',
  Verified: 'Terverifikasi',
  'Organization identity': 'Identitas organisasi',
  'Monitoring defaults': 'Default pemantauan',
  'Commands and retention': 'Perintah dan retensi',
  'Data isolation': 'Isolasi data',
  'Local safety boundary': 'Batas keselamatan lokal',
  'Admin-only changes': 'Perubahan khusus admin',
  'Delivery channels': 'Saluran pengiriman',
  'Event categories': 'Kategori peristiwa',
  'Quiet hours': 'Jam tenang',
  Start: 'Mulai',
  End: 'Selesai',
  Instant: 'Seketika',
  'Hourly digest': 'Ringkasan per jam',
  'Daily digest': 'Ringkasan harian',
  'Simulation controls': 'Kontrol simulasi',
  'Device scenarios': 'Skenario perangkat',
  'Simulator log': 'Log simulator',
  'No simulator events yet.': 'Belum ada peristiwa simulator.',
  'Live mode is active': 'Mode live sedang aktif',
  'Open live monitoring': 'Buka pemantauan langsung',
  Ticks: 'Siklus',
  Devices: 'Perangkat',
  Warnings: 'Peringatan',
  Speed: 'Kecepatan',
  'Event history': 'Riwayat peristiwa',
  'Events in view': 'Peristiwa dalam tampilan',
  Incidents: 'Insiden',
  Commands: 'Perintah',
  'Chronological record': 'Catatan kronologis',
  'Awaiting samples': 'Menunggu sampel',
  'Something went wrong': 'Terjadi kesalahan',
  'Access restricted': 'Akses dibatasi',
  'Return to overview': 'Kembali ke ringkasan',
  'IIoT safety platform': 'Platform keselamatan IIoT',
  'Industrial gas safety': 'Keselamatan gas industri',
  'Local demo workspace': 'Workspace demo lokal',
  'Cloud workspace': 'Workspace cloud',
  'Gas safety operations, without blind spots.': 'Operasi keselamatan gas tanpa titik buta.',
  'Monitor MQ-2 sensor telemetry, verify device health, acknowledge alerts and control approved non-safety equipment — with organization-isolated access and a complete audit trail.':
    'Pantau telemetri sensor MQ-2, verifikasi kesehatan perangkat, akui alert, dan kendalikan peralatan non-keselamatan yang disetujui — dengan akses terisolasi per organisasi dan jejak audit lengkap.',
  'Local alarm logic stays authoritative on the device': 'Logika alarm lokal tetap menjadi otoritas di perangkat',
  'Raw ADC and calibrated estimates are never conflated': 'ADC mentah dan estimasi terkalibrasi tidak pernah dicampur',
  'Role-based access enforced in the interface and database': 'Akses berbasis peran diberlakukan di antarmuka dan database',
  'Every command acknowledged by the device before “executed”': 'Setiap perintah harus diakui perangkat sebelum berstatus “dijalankan”',
  'Organization data isolation · RLS ready': 'Isolasi data organisasi · siap dengan RLS',
  'Back to site': 'Kembali ke situs',
  'Back to industrax.io': 'Kembali ke industrax.io',
  'Demo authentication — no external email is sent': 'Autentikasi demo — tidak ada email eksternal yang dikirim',
  'Supabase authentication': 'Autentikasi Supabase',
  'Dismiss notification': 'Tutup notifikasi',
  'Hide password': 'Sembunyikan kata sandi',
  'Show password': 'Tampilkan kata sandi',
  Close: 'Tutup',
  'Dismiss demo banner': 'Tutup banner demo',
  'Close navigation overlay': 'Tutup lapisan navigasi',
  'Account menu': 'Menu akun',
  Profile: 'Profil',
  'Sign out': 'Keluar',
  'Demo telemetry': 'Telemetri demo',
  Simulator: 'Simulator',
  'Disable alert sounds': 'Matikan suara alert',
  'Enable alert sounds': 'Nyalakan suara alert',
  'Alert sounds enabled': 'Suara alert aktif',
  'Test alert sound': 'Uji suara alert',
  Workspace: 'Workspace',
  'Command center': 'Pusat kendali',
  'Operations overview': 'Ringkasan operasional',
  'Live monitoring': 'Pemantauan langsung',
  'Device management': 'Manajemen perangkat',
  'Facility management': 'Manajemen fasilitas',
  'Alert center': 'Pusat alert',
  'Team Management': 'Manajemen Tim',
  'Team management': 'Manajemen tim',
  'User profile': 'Profil pengguna',
  'Application settings': 'Pengaturan aplikasi',
  'Notification settings': 'Pengaturan notifikasi',
  'Demo simulator': 'Simulator demo',
  'Device detail': 'Detail perangkat',
  'Facility detail': 'Detail fasilitas',
  'Incident detail': 'Detail insiden',
  'No current samples': 'Belum ada sampel saat ini',
  'No samples yet': 'Belum ada sampel',
  'No device selected': 'Belum ada perangkat dipilih',
  Availability: 'Ketersediaan',
  'Registered devices': 'Perangkat terdaftar',
  'Active fleet in scope': 'Armada aktif dalam cakupan',
  'Active warnings': 'Peringatan aktif',
  'Unresolved warning alerts': 'Alert peringatan yang belum selesai',
  'Critical incidents': 'Insiden kritis',
  'Open critical incidents': 'Insiden kritis terbuka',
  'Average raw ADC': 'Rata-rata ADC mentah',
  'Environmental condition': 'Kondisi lingkungan',
  'Active alerts': 'Alert aktif',
  'Devices offline': 'Perangkat offline',
  'Last telemetry': 'Telemetri terakhir',
  'Gas readings over time': 'Pembacaan gas dari waktu ke waktu',
  'Raw ADC series': 'Seri ADC mentah',
  'Select device': 'Pilih perangkat',
  'No readings for this device yet': 'Belum ada pembacaan untuk perangkat ini',
  'Start the demo simulator or wait for the next hardware sample. Charts never fabricate missing data.':
    'Mulai simulator demo atau tunggu sampel perangkat keras berikutnya. Grafik tidak pernah mengarang data yang hilang.',
  Voltage: 'Tegangan',
  'Gas classification': 'Klasifikasi gas',
  'Last update': 'Pembaruan terakhir',
  'Calibrated estimate available · thresholds {{warning}}/{{danger}} ADC':
    'Estimasi terkalibrasi tersedia · ambang {{warning}}/{{danger}} ADC',
  'Raw sensor reading — not calibrated. ppm is intentionally not estimated.':
    'Pembacaan sensor mentah — belum terkalibrasi. ppm sengaja tidak diestimasi.',
  'Live view': 'Tampilan langsung',
  'Device status': 'Status perangkat',
  'Connection, freshness and gas state per registered node': 'Koneksi, kesegaran data, dan status gas setiap node terdaftar',
  'Requires operator action': 'Memerlukan tindakan operator',
  'Recent activity': 'Aktivitas terbaru',
  'Alerts, devices, commands and team events': 'Alert, perangkat, perintah, dan aktivitas tim',
  'No active alerts': 'Tidak ada alert aktif',
  'All monitored conditions are within configured limits.': 'Semua kondisi yang dipantau berada dalam batas yang dikonfigurasi.',
  'Open alert center': 'Buka pusat alert',
  'No activity recorded yet.': 'Belum ada aktivitas yang tercatat.',
  'View event history': 'Lihat riwayat peristiwa',
  'System pipeline': 'Alur sistem',
  'Cloud path status and data provenance': 'Status jalur cloud dan asal data',
  'MQTT transport (mock)': 'Transport MQTT (mock)',
  'In-memory topic bus': 'Bus topik dalam memori',
  'MQTT bridge': 'Bridge MQTT',
  'Backend-mediated': 'Dimediasi backend',
  'Telemetry ingestion': 'Ingesti telemetri',
  'Schema + replay validation': 'Validasi skema + replay',
  'Safety engine': 'Mesin keselamatan',
  'Safety workflow': 'Alur keselamatan',
  'Heartbeat monitor': 'Monitor heartbeat',
  'Freshness monitor': 'Monitor kesegaran',
  'MQTT adapter': 'Adapter MQTT',
  'Command supervisor': 'Pengawas perintah',
  'Threshold evaluation active': 'Evaluasi ambang aktif',
  'Local persistence': 'Persistensi lokal',
  'Browser storage, cross-tab sync': 'Penyimpanan browser, sinkronisasi lintas tab',
  'Supabase cloud': 'Cloud Supabase',
  'Postgres + Realtime': 'Postgres + Realtime',
  'Device-local alarm logic is independent. Cloud loss does not disable the ESP32 buzzer, relay or interlock.':
    'Logika alarm lokal perangkat bersifat independen. Kehilangan koneksi cloud tidak menonaktifkan buzzer, relay, atau interlock ESP32.',
  'Refresh data': 'Segarkan data',
  'No telemetry in this period': 'Tidak ada telemetri pada periode ini',
  'Stored readings will appear here when the simulator or hardware publishes.':
    'Pembacaan tersimpan akan muncul di sini saat simulator atau perangkat keras menerbitkannya.',
  'No daily data': 'Tidak ada data harian',
  'No devices in this scope': 'Tidak ada perangkat dalam cakupan ini',
  'No incidents': 'Tidak ada insiden',
  'No facilities': 'Tidak ada fasilitas',
  'samples in the selected view': 'sampel dalam tampilan terpilih',
  'Raw ADC across the selected devices and facilities': 'ADC mentah dari perangkat dan fasilitas terpilih',
  'ADC · not ppm': 'ADC · bukan ppm',
  'Days with stored samples only': 'Hanya hari dengan sampel tersimpan',
  'Current seven days compared with the previous seven days': 'Tujuh hari saat ini dibandingkan dengan tujuh hari sebelumnya',
  'Warning and critical alert creation by day': 'Pembuatan alert peringatan dan kritis per hari',
  'Device uptime and telemetry coverage': 'Waktu aktif perangkat dan cakupan telemetri',
  'Coverage is the share of expected hours with at least one stored sample':
    'Cakupan adalah bagian jam yang diharapkan dengan setidaknya satu sampel tersimpan',
  'Incident workflow states in the selected period': 'Status alur kerja insiden pada periode terpilih',
  'Alert events and registered device count by facility': 'Jumlah event alert dan perangkat terdaftar per fasilitas',
  Warn: 'Peringatan',
  'Last telemetry update': 'Pembaruan telemetri terakhir',
  'Calibrated ppm estimates are shown only when the device calibration record is active.':
    'Estimasi ppm terkalibrasi hanya ditampilkan saat catatan kalibrasi perangkat aktif.',
  'Export data': 'Ekspor data',
  'Generate PDF': 'Buat PDF',
  'Report parameters': 'Parameter laporan',
  'Choose the scope before printing or exporting.': 'Pilih cakupan sebelum mencetak atau mengekspor.',
  'Generated': 'Dibuat',
  to: 'hingga',
  'DEMO DATA — simulated telemetry': 'DATA DEMO — telemetri simulasi',
  'LIVE DATA — cloud telemetry': 'DATA LIVE — telemetri cloud',
  Organization: 'Organisasi',
  'Organization monitoring report': 'Laporan pemantauan organisasi',
  '{{name}} monitoring report': 'Laporan pemantauan {{name}}',
  'Facility filter': 'Filter fasilitas',
  'Device filter': 'Filter perangkat',
  'Data points': 'Titik data',
  'Sensor interpretation': 'Interpretasi sensor',
  Scope: 'Cakupan',
  'Raw ADC is the authoritative measurement in this report. MQ-2 is a broad-response combustible gas and smoke sensor; it does not identify individual gases or provide accurate ppm without installation calibration and validation against a reference instrument.':
    'ADC mentah adalah pengukuran utama dalam laporan ini. MQ-2 adalah sensor gas mudah terbakar dan asap dengan respons luas; sensor ini tidak mengidentifikasi gas individual atau menyediakan ppm akurat tanpa kalibrasi instalasi dan validasi terhadap instrumen referensi.',
  'Threshold values are installation-specific and are not universal exposure limits.':
    'Nilai ambang bersifat khusus instalasi dan bukan batas paparan universal.',
  'Monitoring summary': 'Ringkasan pemantauan',
  Period: 'Periode',
  Samples: 'Sampel',
  'Average ADC': 'Rata-rata ADC',
  Status: 'Status',
  'No stored samples in this period': 'Tidak ada sampel tersimpan pada periode ini',
  'The report intentionally contains no invented history.': 'Laporan ini sengaja tidak berisi riwayat yang dibuat-buat.',
  'Alert history': 'Riwayat alert',
  'No alerts in the selected scope and period.': 'Tidak ada alert pada cakupan dan periode terpilih.',
  'Incident summary': 'Ringkasan insiden',
  'No incidents in the selected scope and period.': 'Tidak ada insiden pada cakupan dan periode terpilih.',
  'INDUSTRAX report · This document is an operational monitoring record, not a certified gas detection or occupational exposure assessment. Local hardware safety logic remains authoritative if cloud services are unavailable.':
    'Laporan INDUSTRAX · Dokumen ini adalah catatan pemantauan operasional, bukan deteksi gas tersertifikasi atau penilaian paparan kerja. Logika keselamatan perangkat keras lokal tetap menjadi otoritas saat layanan cloud tidak tersedia.',
  'Facility aggregate trend': 'Tren agregat fasilitas',
  'Mean raw ADC across {{devices}} reporting devices · {{samples}} samples · {{period}}':
    'Rata-rata ADC mentah dari {{devices}} perangkat yang melapor · {{samples}} sampel · {{period}}',
  'No facility telemetry in this period': 'Tidak ada telemetri fasilitas pada periode ini',
  'Aggregates are computed only from stored samples. Missing data is not interpolated.':
    'Agregat hanya dihitung dari sampel tersimpan. Data yang hilang tidak diinterpolasi.',
  'Open alerts': 'Alert terbuka',
  'Facility record': 'Catatan fasilitas',
  'Connection, freshness and gas state': 'Koneksi, kesegaran data, dan status gas',
  'Facility condition is derived from the worst active device state and open alert severity. It is not a certified area classification.':
    'Kondisi fasilitas ditentukan dari status perangkat aktif terburuk dan tingkat keparahan alert terbuka. Ini bukan klasifikasi area tersertifikasi.',
  'No facility description recorded.': 'Belum ada deskripsi fasilitas.',
  'No location': 'Tidak ada lokasi',
  'No location recorded': 'Lokasi belum dicatat',
  'Not recorded': 'Belum dicatat',
  'more devices': 'perangkat lainnya',
  'no data': 'tidak ada data',
  unassigned: 'belum ditetapkan',
  'Unassigned location': 'Lokasi belum ditetapkan',
  'Unassigned facility': 'Fasilitas belum ditetapkan',
  'No device linked': 'Tidak ada perangkat tertaut',
  'No linked alert': 'Tidak ada alert tertaut',
  'Back to devices': 'Kembali ke perangkat',
  'Back to facilities': 'Kembali ke fasilitas',
  'Back to event history': 'Kembali ke riwayat peristiwa',
  'Device not found': 'Perangkat tidak ditemukan',
  'Facility not found': 'Fasilitas tidak ditemukan',
  'Incident not found': 'Insiden tidak ditemukan',
  'This device does not exist in your organization, or it was removed.':
    'Perangkat ini tidak ada di organisasi Anda atau telah dihapus.',
  'This facility does not exist in your organization.': 'Fasilitas ini tidak ada di organisasi Anda.',
  'This incident is not available in your organization.': 'Insiden ini tidak tersedia di organisasi Anda.',
  'No matching device': 'Tidak ada perangkat yang cocok',
  'No matching facility': 'Tidak ada fasilitas yang cocok',
  'No matching incident': 'Tidak ada insiden yang cocok',
  'Check the device ID or return to device management.': 'Periksa ID perangkat atau kembali ke manajemen perangkat.',
  'Check the facility or return to facility management.': 'Periksa fasilitas atau kembali ke manajemen fasilitas.',
  'The record may have been removed, or the URL may be invalid.': 'Catatan mungkin telah dihapus atau URL tidak valid.',
  'Device information': 'Informasi perangkat',
  'Heartbeat history': 'Riwayat heartbeat',
  'Incident history': 'Riwayat insiden',
  'Telemetry records': 'Catatan telemetri',
  'No telemetry stored': 'Tidak ada telemetri tersimpan',
  'Samples appear after ingestion.': 'Sampel muncul setelah proses ingesti.',
  Timestamp: 'Stempel waktu',
  'Estimated ppm': 'Perkiraan ppm',
  State: 'Status',
  Received: 'Diterima',
  RSSI: 'RSSI',
  Uptime: 'Waktu aktif',
  Source: 'Sumber',
  'Thresholds': 'Ambang batas',
  'Per-installation raw ADC limits': 'Batas ADC mentah per instalasi',
  'raw ADC': 'ADC mentah',
  'Thresholds are not universal safety limits. Configure them with a risk assessment for this installation and validate against the local alarm setpoints.':
    'Ambang batas bukan batas keselamatan universal. Konfigurasikan dengan penilaian risiko untuk instalasi ini dan validasikan terhadap setpoint alarm lokal.',
  'Single-point linear approximation': 'Aproksimasi linear satu titik',
  'The device has no valid reference calibration. Estimated concentration is intentionally suppressed rather than fabricated.':
    'Perangkat tidak memiliki kalibrasi referensi yang valid. Perkiraan konsentrasi sengaja disembunyikan, bukan dibuat-buat.',
  'Recalibrate': 'Kalibrasi ulang',
  Clear: 'Hapus',
  'Clear calibration': 'Hapus kalibrasi',
  'Clear calibration?': 'Hapus kalibrasi?',
  'ppm estimation will be disabled and the device will report raw ADC only until a new calibration is recorded.':
    'Estimasi ppm akan dinonaktifkan dan perangkat hanya melaporkan ADC mentah sampai kalibrasi baru dicatat.',
  'Actuator state': 'Status aktuator',
  'Last confirmed state reported by the device — not an optimistic UI toggle.':
    'Status terakhir yang dikonfirmasi perangkat — bukan toggle UI optimistis.',
  'Auxiliary fan': 'Kipas bantu',
  'Non-safety circulation': 'Sirkulasi non-keselamatan',
  'Status LED': 'LED status',
  'Enclosure identification': 'Identifikasi enclosure',
  'Danger zone': 'Zona bahaya',
  'Delete this device': 'Hapus perangkat ini',
  'Removes telemetry, alerts and commands. This does not affect hardware safety logic.':
    'Menghapus telemetri, alert, dan perintah. Ini tidak memengaruhi logika keselamatan perangkat keras.',
  'No description recorded.': 'Belum ada deskripsi.',
  'stored samples': 'sampel tersimpan',
  'raw ADC is authoritative': 'ADC mentah adalah sumber utama',
  opened: 'dibuka',
  'No samples in this period': 'Tidak ada sampel pada periode ini',
  'The chart is not filled with invented data. Start the simulator or wait for hardware telemetry.':
    'Grafik tidak diisi dengan data yang dibuat-buat. Mulai simulator atau tunggu telemetri perangkat keras.',
  'Calibrated ppm avg': 'Rata-rata ppm terkalibrasi',
  Minimum: 'Minimum',
  Average: 'Rata-rata',
  Maximum: 'Maksimum',
  'Sensor health': 'Kesehatan sensor',
  Unknown: 'Tidak diketahui',
  'Last reading': 'Pembacaan terakhir',
  'Freshness limit': 'Batas kesegaran',
  'Local buzzer and relay logic run on the device. Cloud loss does not disable them.':
    'Logika buzzer dan relay lokal berjalan di perangkat. Kehilangan cloud tidak menonaktifkannya.',
  'No registered devices': 'Belum ada perangkat terdaftar',
  'Register a device before selecting a simulated scenario.': 'Daftarkan perangkat sebelum memilih skenario simulasi.',
  'Start the simulator or wait for hardware telemetry.': 'Mulai simulator atau tunggu telemetri perangkat keras.',
  'Refresh readings': 'Segarkan pembacaan',
  'No temperature': 'Tidak ada suhu',
  'Interval {{seconds}}s': 'Interval {{seconds}} detik',
  'In scope': 'Dalam cakupan',
  'Gas warning': 'Peringatan gas',
  'Gas danger': 'Bahaya gas',
  'Simulated feed': 'Feed simulasi',
  'Live feed': 'Feed live',
  'New alerts': 'Alert baru',
  Unacknowledged: 'Belum diakui',
  'Immediate attention': 'Perhatian segera',
  'Active warning severity': 'Tingkat peringatan aktif',
  'Resolved today': 'Selesai hari ini',
  'Operator verified': 'Diverifikasi operator',
  'Device health alerts': 'Alert kesehatan perangkat',
  'Offline · stale · fault': 'Offline · usang · gangguan',
  alerts: 'alert',
  Reading: 'Pembacaan',
  'Gas state now': 'Status gas saat ini',
  detected: 'terdeteksi',
  operator: 'operator',
  'Not acknowledged': 'Belum diakui',
  'Operator notes': 'Catatan operator',
  'No notes recorded. Notes are added when acknowledging or resolving.':
    'Belum ada catatan. Catatan ditambahkan saat alert diakui atau diselesaikan.',
  'Select an alert': 'Pilih alert',
  'Choose an alert from the list to review readings, operator notes and resolution state.':
    'Pilih alert dari daftar untuk meninjau pembacaan, catatan operator, dan status penyelesaian.',
  'Safety incident': 'Insiden keselamatan',
  'Incident context': 'Konteks insiden',
  'Source alert': 'Alert sumber',
  'Assigned owner': 'Penanggung jawab',
  Open: 'Terbuka',
  Closed: 'Ditutup',
  Opened: 'Dibuka',
  'Configured threshold': 'Ambang terkonfigurasi',
  events: 'event',
  'Operator and system actions remain immutable history.': 'Tindakan operator dan sistem tetap menjadi riwayat yang tidak berubah.',
  'No timeline events recorded.': 'Belum ada event timeline yang tercatat.',
  Latest: 'Terbaru',
  'Response record': 'Catatan respons',
  'Document what was verified and what happens next.': 'Dokumentasikan apa yang diverifikasi dan langkah berikutnya.',
  'Workflow status': 'Status alur kerja',
  Owner: 'Penanggung jawab',
  'Last active': 'Aktif terakhir',
  'Root cause': 'Akar penyebab',
  'Corrective action': 'Tindakan korektif',
  'Area inspection, personnel contacted, temporary controls…': 'Inspeksi area, personel yang dihubungi, kontrol sementara…',
  'Pending investigation or confirmed cause…': 'Menunggu investigasi atau penyebab yang telah dikonfirmasi…',
  'Maintenance, process change, retraining or follow-up…': 'Pemeliharaan, perubahan proses, pelatihan ulang, atau tindak lanjut…',
  'Save record': 'Simpan catatan',
  'Resolve incident': 'Selesaikan insiden',
  'This incident was closed at {{time}}. The source alert has its own acknowledgment and resolution lifecycle.':
    'Insiden ini ditutup pada {{time}}. Alert sumber memiliki siklus pengakuan dan penyelesaian sendiri.',
  'A lower sensor reading does not close an incident automatically. Resolve only after the area and corrective action have been verified.':
    'Pembacaan sensor yang lebih rendah tidak menutup insiden secara otomatis. Selesaikan hanya setelah area dan tindakan korektif diverifikasi.',
  'Safety boundary': 'Batas keselamatan',
  'Local alarm logic, ventilation interlocks and emergency systems remain independent of this cloud incident workflow.':
    'Logika alarm lokal, interlock ventilasi, dan sistem darurat tetap independen dari alur kerja insiden cloud ini.',
  'Resolve this incident?': 'Selesaikan insiden ini?',
  'Confirm that the area was checked, the cause was addressed or documented, and the response record is complete.':
    'Konfirmasikan bahwa area telah diperiksa, penyebab telah ditangani atau didokumentasikan, dan catatan respons telah lengkap.',
  'Actions for {{name}}': 'Tindakan untuk {{name}}',
  'Open {{name}}': 'Buka {{name}}',
  'Search devices': 'Cari perangkat',
  'Search alerts': 'Cari alert',
  'Search by name, hardware ID, location…': 'Cari berdasarkan nama, ID perangkat keras, lokasi…',
  'Search event, device, actor or detail…': 'Cari event, perangkat, aktor, atau detail…',
  'No devices registered': 'Belum ada perangkat terdaftar',
  'Register the first ESP32 + MQ-2 node. Until it sends a heartbeat it remains offline and is not treated as monitoring.':
    'Daftarkan node ESP32 + MQ-2 pertama. Sampai mengirim heartbeat, node tetap offline dan tidak dianggap memantau.',
  'No facilities yet': 'Belum ada fasilitas',
  'Create a facility so operators can localize alerts and compare conditions by area.':
    'Buat fasilitas agar operator dapat melokalkan alert dan membandingkan kondisi per area.',
  'Monitored areas': 'Area yang dipantau',
  'Across all facilities': 'Di semua fasilitas',
  'Unassigned devices': 'Perangkat belum ditetapkan',
  'Assign for localization': 'Tetapkan untuk pelokalan',
  'Physical areas in scope': 'Area fisik dalam cakupan',
  'Facility type': 'Tipe fasilitas',
  'Facility name': 'Nama fasilitas',
  'Facility created': 'Fasilitas dibuat',
  'Facility updated': 'Fasilitas diperbarui',
  '{{name}} is available for device assignment.': '{{name}} tersedia untuk penetapan perangkat.',
  'Unable to save facility': 'Tidak dapat menyimpan fasilitas',
  'Facilities group devices and telemetry by physical area so operators can localize an event.':
    'Fasilitas mengelompokkan perangkat dan telemetri berdasarkan area fisik agar operator dapat melokalkan event.',
  'Packaging Hall': 'Gedung Pengemasan',
  'Building 4 · East wing': 'Gedung 4 · Sayap timur',
  'Processes, hazards and access restrictions relevant to gas monitoring.':
    'Proses, bahaya, dan batas akses yang relevan dengan pemantauan gas.',
  'Device configuration': 'Konfigurasi perangkat',
  'Device configuration saved': 'Konfigurasi perangkat disimpan',
  'Device registered': 'Perangkat terdaftar',
  'Threshold and assignment changes are recorded in the audit trail.':
    'Perubahan ambang dan penetapan dicatat dalam jejak audit.',
  '{{deviceId}} is registered. It will appear online after the first heartbeat.':
    '{{deviceId}} terdaftar. Perangkat akan tampil online setelah heartbeat pertama.',
  'Unable to save device': 'Tidak dapat menyimpan perangkat',
  'Update assignment, hardware metadata and sensor-specific thresholds. The hardware ID is immutable.':
    'Perbarui penetapan, metadata perangkat keras, dan ambang khusus sensor. ID perangkat keras tidak dapat diubah.',
  'Add an ESP32 + MQ-2 node. It remains offline until a valid heartbeat and telemetry arrive.':
    'Tambahkan node ESP32 + MQ-2. Node tetap offline sampai heartbeat dan telemetri valid diterima.',
  'Hardware ID': 'ID perangkat keras',
  Immutable: 'Tidak dapat diubah',
  'Display name': 'Nama tampilan',
  'Select facility': 'Pilih fasilitas',
  'Installation location': 'Lokasi instalasi',
  'What this sensor covers, local alarm behaviour and access notes.':
    'Cakupan sensor ini, perilaku alarm lokal, dan catatan akses.',
  'Thresholds are raw ADC limits configured for this installation. They are not universal safety limits and do not replace a certified gas detection system. Calibration is recorded separately and is never inferred.':
    'Ambang adalah batas ADC mentah yang dikonfigurasi untuk instalasi ini. Ambang bukan batas keselamatan universal dan tidak menggantikan sistem deteksi gas tersertifikasi. Kalibrasi dicatat terpisah dan tidak pernah disimpulkan.',
  'Warning threshold (ADC)': 'Ambang peringatan (ADC)',
  'Danger threshold (ADC)': 'Ambang bahaya (ADC)',
  'Calibration recorded': 'Kalibrasi dicatat',
  'ppm estimates are now enabled for this device using the recorded linear approximation. Validate before relying on them.':
    'Estimasi ppm kini aktif untuk perangkat ini menggunakan aproksimasi linear yang dicatat. Validasi sebelum mengandalkannya.',
  'Unable to record calibration': 'Tidak dapat mencatat kalibrasi',
  'Select a device first.': 'Pilih perangkat terlebih dahulu.',
  'Clean-air ADC': 'ADC udara bersih',
  'Reference ADC': 'ADC referensi',
  'Reference concentration (ppm)': 'Konsentrasi referensi (ppm)',
  'Known test gas': 'Gas uji yang diketahui',
  'Calibration notes': 'Catatan kalibrasi',
  'Reference instrument, gas mixture, environmental conditions, operator.':
    'Instrumen referensi, campuran gas, kondisi lingkungan, operator.',
  'A single-point linear approximation does not identify gas species. The MQ-2 responds broadly to combustible gases and smoke. Recalibrate when the sensor, enclosure or environment changes.':
    'Aproksimasi linear satu titik tidak mengidentifikasi spesies gas. MQ-2 merespons luas terhadap gas mudah terbakar dan asap. Kalibrasi ulang saat sensor, enclosure, atau lingkungan berubah.',
  'Invitation created': 'Undangan dibuat',
  '{{email}} is listed as invited. Demo mode does not send external email.':
    '{{email}} tercatat sebagai undangan. Mode demo tidak mengirim email eksternal.',
  'An invitation email is being delivered to {{email}}.': 'Email undangan sedang dikirim ke {{email}}.',
  'Unable to invite member': 'Tidak dapat mengundang anggota',
  'Invitations are scoped to this organization. Roles are enforced by database row-level security, not only by the interface.':
    'Undangan dibatasi untuk organisasi ini. Peran diberlakukan oleh row-level security database, bukan hanya oleh antarmuka.',
  'Shift Supervisor': 'Supervisor Shift',
  'Demo mode records the invitation locally. No email is sent and no external account is created.':
    'Mode demo mencatat undangan secara lokal. Tidak ada email yang dikirim dan akun eksternal tidak dibuat.',
  'The invitation email is sent by a server-side function. The service role key never reaches the browser.':
    'Email undangan dikirim oleh fungsi sisi server. Kunci service role tidak pernah sampai ke browser.',
  'No members match these filters': 'Tidak ada anggota yang sesuai filter ini',
  'Invite a colleague or clear the search and role filters.': 'Undang kolega atau hapus filter pencarian dan peran.',
  'Loading organization members…': 'Memuat anggota organisasi…',
  Members: 'Anggota',
  'Organization accounts': 'Akun organisasi',
  Active: 'Aktif',
  'Can access workspace': 'Dapat mengakses workspace',
  Invited: 'Diundang',
  'Awaiting acceptance': 'Menunggu penerimaan',
  Administrators: 'Administrator',
  'Can manage access': 'Dapat mengelola akses',
  'All roles': 'Semua peran',
  'All statuses': 'Semua status',
  Suspended: 'Ditangguhkan',
  'Pending member': 'Anggota menunggu',
  You: 'Anda',
  'Suspend access': 'Tangguhkan akses',
  'Restore access': 'Pulihkan akses',
  'Remove member': 'Hapus anggota',
  'Remove member?': 'Hapus anggota?',
  'Remove {{name}}?': 'Hapus {{name}}?',
  'This revokes the member’s organization access. Their historical activity remains in the audit log.':
    'Ini mencabut akses anggota ke organisasi. Aktivitas historisnya tetap ada di log audit.',
  'Membership and organization isolation are enforced by Supabase RLS in live mode. The demo workspace uses the same repository boundary with local persistence.':
    'Keanggotaan dan isolasi organisasi diberlakukan oleh RLS Supabase dalam mode live. Workspace demo menggunakan batas repository yang sama dengan persistensi lokal.',
  'Your role does not include command authorization. Approved commands are limited to non-safety auxiliary equipment.':
    'Peran Anda tidak mencakup otorisasi perintah. Perintah yang disetujui terbatas pada peralatan bantu non-keselamatan.',
  'Approved non-safety actuators and diagnostics. Every command is audited.':
    'Aktuator dan diagnostik non-keselamatan yang disetujui. Setiap perintah diaudit.',
  'Non-safety only': 'Hanya non-keselamatan',
  'Emergency shutdown, fire suppression, safety ventilation and alarm silencing are blocked by policy and must remain on independent hardware. A command is never shown as executed before a device acknowledgment.':
    'Shutdown darurat, pemadaman api, ventilasi keselamatan, dan pembungkaman alarm diblokir oleh kebijakan dan harus tetap berada di perangkat keras independen. Perintah tidak pernah ditampilkan sebagai dijalankan sebelum diakui perangkat.',
  'Device is offline. Commands will be published but will time out without a device acknowledgment.':
    'Perangkat sedang offline. Perintah akan diterbitkan tetapi akan timeout tanpa pengakuan perangkat.',
  'Command queued': 'Perintah masuk antrean',
  'The command could not be published.': 'Perintah tidak dapat diterbitkan.',
  'Awaiting device acknowledgment. It is not marked executed until the device confirms.':
    'Menunggu pengakuan perangkat. Perintah tidak ditandai dijalankan sampai perangkat mengonfirmasi.',
  'Command rejected': 'Perintah ditolak',
  'Pending → sent → acknowledged → executed': 'Menunggu → terkirim → diakui → dijalankan',
  'No commands issued': 'Belum ada perintah',
  'Approved auxiliary actions appear here with their full acknowledgment lifecycle.':
    'Tindakan bantu yang disetujui muncul di sini bersama siklus pengakuan lengkapnya.',
  'This will publish “{{value}}” to {{device}}. Execution is only confirmed after the device acknowledges.':
    'Ini akan menerbitkan “{{value}}” ke {{device}}. Eksekusi hanya dikonfirmasi setelah perangkat mengakui.',
  'Local safety logic continues to run independently. This command does not disable alarms, interlocks or emergency ventilation.':
    'Logika keselamatan lokal terus berjalan secara independen. Perintah ini tidak menonaktifkan alarm, interlock, atau ventilasi darurat.',
  'Simulation paused': 'Simulasi dijeda',
  'Devices will age out of freshness thresholds.': 'Perangkat akan melewati batas kesegaran data.',
  'Simulation running': 'Simulasi berjalan',
  'DEMO telemetry is publishing through the MQTT pipeline.': 'Telemetri DEMO diterbitkan melalui pipeline MQTT.',
  'DEMO sensor simulator': 'Simulator sensor DEMO',
  Running: 'Berjalan',
  ticks: 'siklus',
  'last publish': 'publikasi terakhir',
  'telemetry labelled DEMO': 'telemetri berlabel DEMO',
  Pause: 'Jeda',
  Resume: 'Lanjutkan',
  'Demo simulator unavailable': 'Simulator demo tidak tersedia',
  'This workspace is configured for live Supabase data. The simulator is disabled to prevent mixing test and hardware telemetry.':
    'Workspace ini dikonfigurasi untuk data Supabase live. Simulator dinonaktifkan untuk mencegah pencampuran telemetri uji dan perangkat keras.',
  'Use the backend MQTT bridge and registered hardware devices for telemetry.':
    'Gunakan bridge MQTT backend dan perangkat keras terdaftar untuk telemetri.',
  Publishing: 'Menerbitkan',
  'DEMO DATA ONLY.': 'HANYA DATA DEMO.',
  'This simulator is not connected to physical sensors and must not be used for safety decisions. Local hardware alarms remain independent in a future live installation.':
    'Simulator ini tidak terhubung ke sensor fisik dan tidak boleh digunakan untuk keputusan keselamatan. Alarm perangkat keras lokal tetap independen pada instalasi live mendatang.',
  Last: 'Terakhir',
  'Registered in scope': 'Terdaftar dalam cakupan',
  'Open alert records': 'Catatan alert terbuka',
  'Publish interval multiplier': 'Pengali interval publikasi',
  'Controls persist locally and are shared across demo tabs with leader-election protection.':
    'Kontrol tersimpan secara lokal dan dibagikan antar tab demo dengan perlindungan pemilihan pemimpin.',
  'Pause simulation': 'Jeda simulasi',
  'Start simulation': 'Mulai simulasi',
  'Reset scenarios': 'Reset skenario',
  'Changing a scenario immediately changes the next simulated publish.':
    'Mengubah skenario langsung mengubah publikasi simulasi berikutnya.',
  'scenario types': 'tipe skenario',
  'no current reading': 'belum ada pembacaan saat ini',
  'Latest control and transport events': 'Event kontrol dan transport terbaru',
  'Telemetry is persisted as': 'Telemetri disimpan sebagai',
  and: 'dan',
  'Hardware readings will use the same validation pipeline but remain visibly distinct.':
    'Pembacaan perangkat keras akan menggunakan pipeline validasi yang sama tetapi tetap terlihat berbeda.',
  'Alert events': 'Event alert',
  'matching events': 'event yang cocok',
  'No events match these filters': 'Tidak ada event yang cocok dengan filter ini',
  'Try a broader date range or clear the search and severity filters.':
    'Coba rentang tanggal yang lebih luas atau hapus filter pencarian dan keparahan.',
  'A unified audit view of alerts, incidents, commands, device activity and operator actions.':
    'Tampilan audit terpadu untuk alert, insiden, perintah, aktivitas perangkat, dan tindakan operator.',
  'Search name, email or job title…': 'Cari nama, email, atau jabatan…',
  'Shown in the workspace shell, reports and notification context.':
    'Ditampilkan di shell workspace, laporan, dan konteks notifikasi.',
  Plan: 'Paket',
  'Plan changes are handled by platform administration.': 'Perubahan paket ditangani oleh administrasi platform.',
  'IANA name, e.g. Europe/Stockholm': 'Nama IANA, mis. Europe/Stockholm',
  'Optional notification destination': 'Tujuan notifikasi opsional',
  'Raw ADC and freshness defaults used when a device has no more specific configuration.':
    'Default ADC mentah dan kesegaran data saat perangkat tidak memiliki konfigurasi yang lebih spesifik.',
  'Default warning ADC': 'ADC peringatan default',
  'Default danger ADC': 'ADC bahaya default',
  'Stale after (seconds)': 'Usang setelah (detik)',
  'Offline after (seconds)': 'Offline setelah (detik)',
  'Operational timeouts and the high-frequency telemetry retention window.':
    'Timeout operasional dan jendela retensi telemetri frekuensi tinggi.',
  'Command timeout (seconds)': 'Timeout perintah (detik)',
  'Data retention (days)': 'Retensi data (hari)',
  'Every operational record is scoped to an organization. Live mode applies RLS policies on every table.':
    'Setiap catatan operasional dibatasi untuk satu organisasi. Mode live menerapkan kebijakan RLS pada setiap tabel.',
  'Cloud settings never disable device-local alarm, relay or interlock logic.':
    'Pengaturan cloud tidak pernah menonaktifkan logika alarm, relay, atau interlock lokal perangkat.',
  'You can update these organization defaults.': 'Anda dapat memperbarui default organisasi ini.',
  'Only organization administrators can update these defaults.':
    'Hanya administrator organisasi yang dapat memperbarui default ini.',
  'Device thresholds override these defaults after registration.':
    'Ambang perangkat menggantikan default ini setelah registrasi.',
  'Email delivery is server-side in live mode and is not sent from the browser.':
    'Pengiriman email dilakukan sisi server dalam mode live dan tidak dikirim dari browser.',
  'In-app enabled': 'Dalam aplikasi aktif',
  'In-app muted': 'Dalam aplikasi dibisukan',
  'In-app notifications': 'Notifikasi dalam aplikasi',
  'Notification center and critical desktop alerts.': 'Pusat notifikasi dan alert desktop kritis.',
  'Enable in-app notifications': 'Aktifkan notifikasi dalam aplikasi',
  'Email notifications': 'Notifikasi email',
  'Delivered to your verified account email through a server-side provider.':
    'Dikirim ke email akun terverifikasi melalui penyedia sisi server.',
  'Enable email notifications': 'Aktifkan notifikasi email',
  'Email delivery cadence': 'Jadwal pengiriman email',
  'Email is an additional channel; it never replaces local alarms or the in-app alert record.':
    'Email adalah kanal tambahan; tidak pernah menggantikan alarm lokal atau catatan alert dalam aplikasi.',
  'Categories apply to both enabled delivery channels.': 'Kategori berlaku untuk kedua kanal pengiriman yang aktif.',
  'Enable {{label}} notifications': 'Aktifkan notifikasi {{label}}',
  'Quiet hours affect optional notification delivery, not device-local safety response.':
    'Jam tenang memengaruhi pengiriman notifikasi opsional, bukan respons keselamatan lokal perangkat.',
  'Enable quiet hours': 'Aktifkan jam tenang',
  'Critical event records are still created immediately.': 'Catatan event kritis tetap dibuat segera.',
  'Save preferences': 'Simpan preferensi',
  'Profile saved': 'Profil disimpan',
  '{{name}} account details were updated.': 'Detail akun {{name}} telah diperbarui.',
  'Unable to save profile': 'Tidak dapat menyimpan profil',
  'Organization-isolated account': 'Akun terisolasi organisasi',
  'These details identify you in operator notes and audit records.':
    'Detail ini mengidentifikasi Anda dalam catatan operator dan catatan audit.',
  'Control room operator': 'Operator ruang kontrol',
  'Profile image URL': 'URL gambar profil',
  'Email verification': 'Verifikasi email',
  'Your email address is verified and can access the workspace.':
    'Alamat email Anda terverifikasi dan dapat mengakses workspace.',
  'Verification is required before protected monitoring pages can be opened.':
    'Verifikasi diperlukan sebelum halaman pemantauan terlindungi dapat dibuka.',
  'Demo credentials are stored as SHA-256 hashes in local demo state. Configure Supabase Auth before using this application with real accounts.':
    'Kredensial demo disimpan sebagai hash SHA-256 dalam state demo lokal. Konfigurasikan Supabase Auth sebelum menggunakan aplikasi ini dengan akun nyata.',
  'Authentication is handled by Supabase Auth. Organization membership and data access are enforced server-side with RLS.':
    'Autentikasi ditangani oleh Supabase Auth. Keanggotaan organisasi dan akses data diberlakukan di sisi server dengan RLS.',
  'Full name': 'Nama lengkap',
  'Job title': 'Jabatan',
  'Save profile': 'Simpan profil',
  'Loading telemetry…': 'Memuat telemetri…',
  'Mean of stored samples': 'Rata-rata sampel tersimpan',
  'Highest recorded sample': 'Sampel tercatat tertinggi',
  'Created in selected period': 'Dibuat pada periode terpilih',
  'Demo and/or hardware': 'Demo dan/atau perangkat keras',
  'Daily average': 'Rata-rata harian',
  'This week': 'Minggu ini',
  'Previous week': 'Minggu sebelumnya',
  Coverage: 'Cakupan',
  'No devices registered yet': 'Belum ada perangkat terdaftar',
  'No devices registered.': 'Belum ada perangkat terdaftar.',
  'Your workspace is ready. Register the first ESP32 device or use the demo simulator to explore the monitoring workflow.':
    'Workspace Anda siap. Daftarkan perangkat ESP32 pertama atau gunakan simulator demo untuk menjelajahi alur pemantauan.',
  'Register an ESP32 + MQ-2 node to begin monitoring, or open the demo simulator to generate labelled test telemetry.':
    'Daftarkan node ESP32 + MQ-2 untuk memulai pemantauan, atau buka simulator demo untuk menghasilkan telemetri uji berlabel.',
  'Environmental condition, live gas telemetry, device availability and open safety events across your facilities.':
    'Kondisi lingkungan, telemetri gas live, ketersediaan perangkat, dan event keselamatan terbuka di seluruh fasilitas Anda.',
  'Health': 'Kesehatan',
  'Critical gas alert': 'Alert gas kritis',
  'Device offline': 'Perangkat offline',
  'Device recovered': 'Perangkat pulih',
  'Stale telemetry': 'Telemetri usang',
  'Sensor fault': 'Gangguan sensor',
  'Command failed': 'Perintah gagal',
  System: 'Sistem',
  Production: 'Produksi',
  'Chemical storage': 'Penyimpanan bahan kimia',
  Warehouse: 'Gudang',
  Workshop: 'Bengkel',
  'Utility room': 'Ruang utilitas',
  Other: 'Lainnya',
  'Super Admin': 'Super Admin',
  'Organization Admin': 'Administrator Organisasi',
  Operator: 'Operator',
  Viewer: 'Viewer',
  'Platform administration, global configuration and support access.':
    'Administrasi platform, konfigurasi global, dan akses dukungan.',
  'Organization settings, facilities, devices, team and thresholds.':
    'Pengaturan organisasi, fasilitas, perangkat, tim, dan ambang.',
  'Monitor devices, acknowledge alerts and run authorized commands.':
    'Pantau perangkat, akui alert, dan jalankan perintah yang diotorisasi.',
  'Read-only access to monitoring, analytics and reports.':
    'Akses hanya-baca ke pemantauan, analitik, dan laporan.',
  'Status indicator LED': 'LED indikator status',
  'Diagnostic self-test': 'Uji mandiri diagnostik',
  'Telemetry interval': 'Interval telemetri',
  'Reboot device': 'Nyalakan ulang perangkat',
  'Controls a non-safety auxiliary circulation fan. Local interlocks and safety ventilation are not controlled by this command.':
    'Mengendalikan kipas sirkulasi bantu non-keselamatan. Interlock lokal dan ventilasi keselamatan tidak dikendalikan oleh perintah ini.',
  'Controls the non-safety enclosure status LED used for identification.':
    'Mengendalikan LED status enclosure non-keselamatan untuk identifikasi.',
  'Requests a non-actuating diagnostic cycle. The device reports results; alarms remain under local control.':
    'Meminta siklus diagnostik tanpa aktuasi. Perangkat melaporkan hasil; alarm tetap dikendalikan secara lokal.',
  'Changes how frequently the device publishes readings. Minimum 5 seconds.':
    'Mengubah frekuensi perangkat menerbitkan pembacaan. Minimum 5 detik.',
  'Reboots the telemetry controller. Monitoring is interrupted briefly. Not a safety shutdown and never disables local alarm logic.':
    'Menyalakan ulang pengendali telemetri. Pemantauan terhenti sebentar. Ini bukan shutdown keselamatan dan tidak pernah menonaktifkan logika alarm lokal.',
  'non safety': 'non-keselamatan',
  diagnostic: 'diagnostik',
  maintenance: 'pemeliharaan',
  Pending: 'Menunggu',
  Sent: 'Terkirim',
  Executed: 'Dijalankan',
  Failed: 'Gagal',
  'Timed out': 'Timeout',
  Cancelled: 'Dibatalkan',
  'Acknowledgment records who is responding. It does not close the alert or the incident.':
    'Pengakuan mencatat siapa yang merespons. Ini tidak menutup alert atau insiden.',
  'Resolution is a manual safety decision. The incident record and timeline remain available for review.':
    'Penyelesaian adalah keputusan keselamatan manual. Catatan insiden dan timeline tetap tersedia untuk ditinjau.',
  'Alert acknowledged': 'Alert diakui',
  'Alert resolved': 'Alert diselesaikan',
  'The alert stays visible until an operator resolves it after verification.':
    'Alert tetap terlihat sampai operator menyelesaikannya setelah verifikasi.',
  'Resolution recorded with your note in the audit trail.':
    'Penyelesaian dicatat bersama catatan Anda dalam jejak audit.',
  'Acknowledge alert': 'Akui alert',
  'Area inspected, source isolated, readings normal for 15 minutes…':
    'Area diperiksa, sumber diisolasi, pembacaan normal selama 15 menit…',
  'Area being checked. Ventilation increased. Operator on site.':
    'Area sedang diperiksa. Ventilasi ditingkatkan. Operator berada di lokasi.',
  'A falling reading does not automatically close an incident. This note is the record of human verification.':
    'Pembacaan yang menurun tidak otomatis menutup insiden. Catatan ini adalah rekam verifikasi manusia.',
  'Operator resolved the alert after verification.': 'Operator menyelesaikan alert setelah verifikasi.',
  'No alert selected.': 'Tidak ada alert yang dipilih.',
  'Unable to update the alert.': 'Tidak dapat memperbarui alert.',
  'Verify email': 'Verifikasi email',
  'Email verified': 'Email terverifikasi',
  'Your workspace is now active.': 'Workspace Anda kini aktif.',
  'Verification failed.': 'Verifikasi gagal.',
  'Demo verification link generated': 'Tautan verifikasi demo dibuat',
  'Verification email sent': 'Email verifikasi terkirim',
  'Check your inbox and spam folder.': 'Periksa kotak masuk dan folder spam Anda.',
  'Unable to resend the verification email.': 'Tidak dapat mengirim ulang email verifikasi.',
  'Verifying your email': 'Memverifikasi email Anda',
  'Confirming the verification token and activating your workspace.':
    'Mengonfirmasi token verifikasi dan mengaktifkan workspace Anda.',
  'Validating token…': 'Memvalidasi token…',
  'Your address is confirmed and protected features are unlocked.':
    'Alamat Anda telah dikonfirmasi dan fitur terlindungi telah dibuka.',
  'Need to sign in with a different account?': 'Perlu masuk dengan akun lain?',
  'is verified. Redirecting to your workspace…': 'terverifikasi. Mengarahkan ke workspace Anda…',
  'Open workspace': 'Buka workspace',
  'Verify your email': 'Verifikasi email Anda',
  'Confirm your work email to activate monitoring, alerts and device operations.':
    'Konfirmasikan email kerja Anda untuk mengaktifkan pemantauan, alert, dan operasi perangkat.',
  'Wrong address?': 'Alamat salah?',
  'This demo build does not send external email. Use the local verification link below to complete the flow exactly as a real user would.':
    'Build demo ini tidak mengirim email eksternal. Gunakan tautan verifikasi lokal di bawah untuk menyelesaikan alur seperti pengguna nyata.',
  'We sent a verification link to': 'Kami mengirim tautan verifikasi ke',
  'your email address': 'alamat email Anda',
  'The link expires after 24 hours.': 'Tautan kedaluwarsa setelah 24 jam.',
  'Demo verification link': 'Tautan verifikasi demo',
  'Simulates clicking the link in the verification email.': 'Mensimulasikan klik tautan dalam email verifikasi.',
  'Verify this demo account': 'Verifikasi akun demo ini',
  'Verification problem': 'Masalah verifikasi',
  'Email address': 'Alamat email',
  'Sending…': 'Mengirim…',
  'Resend verification email': 'Kirim ulang email verifikasi',
  'Protected routes remain blocked until the address is verified. Organization membership is validated separately on every request.':
    'Rute terlindungi tetap diblokir sampai alamat diverifikasi. Keanggotaan organisasi divalidasi terpisah pada setiap permintaan.',
  'Page not found': 'Halaman tidak ditemukan',
  '404 · Route not found': '404 · Rute tidak ditemukan',
  'This control-room view does not exist.': 'Tampilan ruang kontrol yang diminta tidak ada.',
  'The requested route is not part of this INDUSTRAX workspace. Safety monitoring on the device remains independent.':
    'Rute yang diminta bukan bagian dari workspace INDUSTRAX ini. Pemantauan keselamatan pada perangkat tetap independen.',
  'Back to overview': 'Kembali ke ringkasan',
  'Back to landing': 'Kembali ke halaman utama',
  WARNING: 'PERINGATAN',
  DANGER: 'BAHAYA',
  'Operator acknowledged the alert. Incident remains open until verified.':
    'Operator mengakui alert. Insiden tetap terbuka sampai diverifikasi.',
  'Recording…': 'Mencatat…',
  'Unexpected error.': 'Terjadi kesalahan tak terduga.',
  'Publishing…': 'Menerbitkan…',
  'Publish command': 'Terbitkan perintah',
  'Confirm {{command}}': 'Konfirmasi {{command}}',
  'Working…': 'Memproses…',
  'Loading Bay Gas Monitor': 'Monitor Gas Bay',
  'Bay 4 · ceiling, 3 m': 'Bay 4 · plafon, 3 m',
  Unassigned: 'Belum ditetapkan',
  raw: 'mentah',
  'lena@company.com': 'lena@company.com',
  'DEMO MODE.': 'MODE DEMO.',
  'Telemetry is simulated and clearly labelled. Not connected to physical hardware and not for safety-critical decisions.':
    'Telemetri disimulasikan dan diberi label jelas. Tidak terhubung ke perangkat keras fisik dan bukan untuk keputusan kritis keselamatan.',
  'Simulation paused.': 'Simulasi dijeda.',
  'INDUSTRAX · Industrial gas monitoring & safety operations':
    'INDUSTRAX · Pemantauan gas industri & operasi keselamatan',
  'DEMO WORKSPACE · LOCAL PERSISTENCE': 'WORKSPACE DEMO · PERSISTENSI LOKAL',
  'LIVE WORKSPACE · SUPABASE CLOUD': 'WORKSPACE LIVE · CLOUD SUPABASE',
  unread: 'belum dibaca',
  'Mark all read': 'Tandai semua sudah dibaca',
  'No notifications yet.': 'Belum ada notifikasi.',
  'Notification preferences': 'Preferensi notifikasi',
  'Your role ({{role}}) does not include this capability. Role permissions are enforced in the interface and by database row-level security.':
    'Peran Anda ({{role}}) tidak mencakup kemampuan ini. Izin peran diberlakukan di antarmuka dan oleh row-level security database.',
  none: 'tidak ada',
  'Expand sidebar': 'Perluas sidebar',
  'Collapse sidebar': 'Ciutkan sidebar',
  'Export CSV': 'Ekspor CSV',
  'Search alerts…': 'Cari alert…',
  Severity: 'Keparahan',
  Type: 'Tipe',
  'Calibrated estimate available': 'Estimasi terkalibrasi tersedia',
  'Raw Sensor Reading — Not Calibrated': 'Pembacaan Sensor Mentah — Belum Terkalibrasi',
  Resolve: 'Selesaikan',
  'Open incident': 'Buka insiden',
  'Resolved by': 'Diselesaikan oleh',
  'Resolution is an operator decision recorded in the audit trail. A reading returning to normal does not close this alert automatically.':
    'Penyelesaian adalah keputusan operator yang dicatat dalam jejak audit. Pembacaan yang kembali normal tidak menutup alert ini secara otomatis.',
  'Calibration cleared': 'Kalibrasi dihapus',
  'The device now reports raw ADC only. No ppm estimate will be shown.':
    'Perangkat kini hanya melaporkan ADC mentah. Estimasi ppm tidak akan ditampilkan.',
  'Unable to clear calibration': 'Tidak dapat menghapus kalibrasi',
  'Device removed': 'Perangkat dihapus',
  'Unable to remove device': 'Tidak dapat menghapus perangkat',
  firmware: 'firmware',
  Calibrate: 'Kalibrasi',
  'More device actions': 'Tindakan perangkat lainnya',
  'ppm estimation is disabled. Record a reference calibration to enable indicative concentration.':
    'Estimasi ppm dinonaktifkan. Catat kalibrasi referensi untuk mengaktifkan konsentrasi indikatif.',
  'no sample': 'tidak ada sampel',
  indicative: 'indikatif',
  'not calibrated': 'belum terkalibrasi',
  'threshold evaluation': 'evaluasi ambang',
  'device configured': 'perangkat dikonfigurasi',
  never: 'tidak pernah',
  samples: 'sampel',
  thresholds: 'ambang batas',
  'Not calibrated': 'Belum terkalibrasi',
  'DEMO simulator': 'simulator DEMO',
  Description: 'Deskripsi',
  'Delete device': 'Hapus perangkat',
  'Delete {{name}}?': 'Hapus {{name}}?',
  'All stored telemetry, alerts and commands for this device are removed. This action cannot be undone.':
    'Semua telemetri, alert, dan perintah tersimpan untuk perangkat ini akan dihapus. Tindakan ini tidak dapat dibatalkan.',
  'Telemetry and alerts for this device were deleted.':
    'Telemetri dan alert untuk perangkat ini telah dihapus.',
  offline: 'offline',
  Calibration: 'Kalibrasi',
  Expired: 'Kedaluwarsa',
  'Thresholds (ADC)': 'Ambang batas (ADC)',
  'Open device': 'Buka perangkat',
  'Edit configuration': 'Edit konfigurasi',
  'Raw ADC is the primary record. Concentration estimates appear only for calibrated devices and remain indicative for the specific installation.':
    'ADC mentah adalah catatan utama. Estimasi konsentrasi hanya muncul untuk perangkat terkalibrasi dan tetap bersifat indikatif untuk instalasi tertentu.',
  'Delete device?': 'Hapus perangkat?',
  'This removes the device, its stored telemetry, alerts and commands from the organization. Historical safety records for other devices are unaffected.':
    'Ini menghapus perangkat, telemetri tersimpan, alert, dan perintahnya dari organisasi. Catatan keselamatan historis perangkat lain tidak terpengaruh.',
  'Facility removed': 'Fasilitas dihapus',
  'Devices were unassigned, not deleted.': 'Perangkat dilepas penetapannya, bukan dihapus.',
  'Unable to remove facility': 'Tidak dapat menghapus fasilitas',
  'Create facility': 'Buat fasilitas',
  'Edit facility': 'Edit fasilitas',
  'Delete facility': 'Hapus fasilitas',
  'Location not recorded': 'Lokasi belum dicatat',
  Alerts: 'Alert',
  'No devices assigned': 'Tidak ada perangkat yang ditetapkan',
  'Open facility': 'Buka fasilitas',
  'Delete facility?': 'Hapus fasilitas?',
  'Devices assigned to this facility become unassigned. Their telemetry and alerts are retained.':
    'Perangkat yang ditetapkan ke fasilitas ini menjadi belum ditetapkan. Telemetri dan alertnya tetap disimpan.',
  'Unknown device': 'Perangkat tidak diketahui',
  'No incident selected.': 'Tidak ada insiden yang dipilih.',
  'Status changed to {{status}}': 'Status diubah menjadi {{status}}',
  'Incident closed after operator review. This does not auto-resolve the source alert.':
    'Insiden ditutup setelah tinjauan operator. Ini tidak otomatis menyelesaikan alert sumber.',
  'Incident workflow updated for continued operator response.':
    'Alur kerja insiden diperbarui untuk respons operator berkelanjutan.',
  'Incident {{status}} — {{reference}}': 'Insiden {{status}} — {{reference}}',
  resolved: 'selesai',
  updated: 'diperbarui',
  'Incident notes updated — {{reference}}': 'Catatan insiden diperbarui — {{reference}}',
  owner: 'penanggung jawab',
  'Incident resolved': 'Insiden diselesaikan',
  'Incident record saved': 'Catatan insiden disimpan',
  'The resolution is recorded. The source alert remains a separate operator workflow.':
    'Penyelesaian telah dicatat. Alert sumber tetap menjadi alur kerja operator terpisah.',
  'The incident timeline and audit trail were updated.':
    'Timeline insiden dan jejak audit telah diperbarui.',
  'Unable to save incident': 'Tidak dapat menyimpan insiden',
  'Saving…': 'Menyimpan…',
  'Warning {{value}} ADC': 'Peringatan {{value}} ADC',
  'Danger {{value}} ADC': 'Bahaya {{value}} ADC',
  'No heartbeat': 'Tidak ada heartbeat',
  Stale: 'Usang',
  'Select a device': 'Pilih perangkat',
  'Last sample': 'Sampel terakhir',
  'ppm is intentionally not estimated. Calibrate against a reference instrument for this installation before using concentration values.':
    'ppm sengaja tidak diestimasi. Kalibrasikan terhadap instrumen referensi untuk instalasi ini sebelum menggunakan nilai konsentrasi.',
  'Notification settings are not loaded.': 'Pengaturan notifikasi belum dimuat.',
  'Notification preferences saved': 'Preferensi notifikasi disimpan',
  'New alert deliveries use these settings.': 'Pengiriman alert baru menggunakan pengaturan ini.',
  'Unable to save notification settings': 'Tidak dapat menyimpan pengaturan notifikasi',
  'Industrial gas monitoring & safety operations': 'Pemantauan gas industri & operasi keselamatan',
  'Settings saved': 'Pengaturan disimpan',
  'New defaults apply to future device evaluations and registrations.':
    'Default baru berlaku untuk evaluasi dan registrasi perangkat berikutnya.',
  'Unable to save settings': 'Tidak dapat menyimpan pengaturan',
  'Save settings': 'Simpan pengaturan',
  'Role updated': 'Peran diperbarui',
  'The new role is now enforced for future actions.': 'Peran baru kini diberlakukan untuk tindakan berikutnya.',
  'Unable to update role': 'Tidak dapat memperbarui peran',
  'Member status updated': 'Status anggota diperbarui',
  'Unable to update member': 'Tidak dapat memperbarui anggota',
  'Member removed': 'Anggota dihapus',
  'Organization access was revoked.': 'Akses organisasi telah dicabut.',
  'Unable to remove member': 'Tidak dapat menghapus anggota',
  'Unable to request a reset.': 'Tidak dapat meminta reset.',
  'Reset your password': 'Atur ulang kata sandi Anda',
  'We will send a time-limited reset link to the verified address on your account.':
    'Kami akan mengirim tautan reset terbatas waktu ke alamat terverifikasi pada akun Anda.',
  'Back to sign in': 'Kembali ke halaman masuk',
  'If an account exists for': 'Jika akun tersedia untuk',
  'a reset link has been issued. The response is intentionally identical for unknown addresses.':
    'tautan reset telah diterbitkan. Respons sengaja dibuat sama untuk alamat yang tidak dikenal.',
  'Demo reset link': 'Tautan reset demo',
  'No email is sent in demo mode. Open the local reset page to set a new password.':
    'Tidak ada email yang dikirim dalam mode demo. Buka halaman reset lokal untuk menetapkan kata sandi baru.',
  'Open reset page': 'Buka halaman reset',
  'Email delivery': 'Pengiriman email',
  'The reset link is sent by Supabase Auth. Check spam if it does not arrive within a few minutes.':
    'Tautan reset dikirim oleh Supabase Auth. Periksa spam jika tidak tiba dalam beberapa menit.',
  'Use a different email': 'Gunakan email lain',
  'Issuing link…': 'Menerbitkan tautan…',
  'Send reset link': 'Kirim tautan reset',
  'Reset links expire after one hour. Requesting a new link invalidates previous links for the account.':
    'Tautan reset kedaluwarsa setelah satu jam. Meminta tautan baru membatalkan tautan sebelumnya untuk akun tersebut.',
  'Welcome back, {{name}}': 'Selamat datang kembali, {{name}}',
  'Signed in as {{name}}': 'Masuk sebagai {{name}}',
  'Demo workspace loaded.': 'Workspace demo dimuat.',
  'Open verification': 'Buka verifikasi',
  'Demo accounts share the password': 'Akun demo menggunakan kata sandi yang sama',
  'Data is stored locally in this browser. No external email is sent.':
    'Data disimpan secara lokal di browser ini. Tidak ada email eksternal yang dikirim.',
  'Workspace created': 'Workspace dibuat',
  'Verify the email to activate the organization.': 'Verifikasi email untuk mengaktifkan organisasi.',
  'Check your inbox for the verification link.': 'Periksa kotak masuk untuk tautan verifikasi.',
  'Workspace ready': 'Workspace siap',
  'Unable to create the account.': 'Tidak dapat membuat akun.',
  'Create your organization': 'Buat organisasi Anda',
  'Set up an isolated industrial workspace. You become the organization administrator.':
    'Siapkan workspace industri yang terisolasi. Anda menjadi administrator organisasi.',
  'Already have an account?': 'Sudah memiliki akun?',
  'Registration failed': 'Registrasi gagal',
  Optional: 'Opsional',
  '10+ characters': '10+ karakter',
  'Confirm password': 'Konfirmasi kata sandi',
  'I accept the': 'Saya menyetujui',
  'acceptable use, safety and privacy terms': 'ketentuan penggunaan yang dapat diterima, keselamatan, dan privasi',
  'including that INDUSTRAX is not a certified gas detection system.':
    'termasuk bahwa INDUSTRAX bukan sistem deteksi gas tersertifikasi.',
  'Creating workspace…': 'Membuat workspace…',
  'Create workspace': 'Buat workspace',
  'Demo mode: the verification step is simulated locally so you can test the full flow without an SMTP provider. A verification link is provided on the next screen.':
    'Mode demo: langkah verifikasi disimulasikan secara lokal agar Anda dapat menguji alur lengkap tanpa penyedia SMTP. Tautan verifikasi tersedia di layar berikutnya.',
  'A verification email will be sent by Supabase Auth. Protected features remain locked until the address is confirmed.':
    'Email verifikasi akan dikirim oleh Supabase Auth. Fitur terlindungi tetap terkunci sampai alamat dikonfirmasi.',
  'Summary for this demonstration build.': 'Ringkasan untuk build demonstrasi ini.',
  Understood: 'Dipahami',
  'Set new password': 'Tetapkan kata sandi baru',
  'Password updated': 'Kata sandi diperbarui',
  'Sign in with your new password.': 'Masuk dengan kata sandi baru Anda.',
  'Unable to reset the password.': 'Tidak dapat mereset kata sandi.',
  'Your new password is active. All previous reset links are invalid.':
    'Kata sandi baru Anda aktif. Semua tautan reset sebelumnya tidak berlaku.',
  'Redirecting to sign in…': 'Mengarahkan ke halaman masuk…',
  'Set a new password': 'Tetapkan kata sandi baru',
  'Choose a strong password that is not reused across operational systems.':
    'Pilih kata sandi kuat yang tidak digunakan ulang di sistem operasional.',
  'Reset link missing': 'Tautan reset tidak ada',
  'Open this page from the reset link generated on the forgot-password screen. Demo tokens are stored locally and expire after one hour.':
    'Buka halaman ini dari tautan reset yang dibuat pada layar lupa kata sandi. Token demo disimpan secara lokal dan kedaluwarsa setelah satu jam.',
  'Recovery session': 'Sesi pemulihan',
  'Supabase validates the recovery session from the email link. If this page was opened directly, request a new reset email.':
    'Supabase memvalidasi sesi pemulihan dari tautan email. Jika halaman ini dibuka langsung, minta email reset baru.',
  'Reset failed': 'Reset gagal',
  'New password': 'Kata sandi baru',
  'Confirm new password': 'Konfirmasi kata sandi baru',
  'Updating…': 'Memperbarui…',
  'Update password': 'Perbarui kata sandi',
  'Passwords are hashed before storage. INDUSTRAX never stores or logs plaintext credentials.':
    'Kata sandi di-hash sebelum disimpan. INDUSTRAX tidak pernah menyimpan atau mencatat kredensial plaintext.',
  'you@company.com': 'you@company.com',
  'ESP32 + MQ-2 ready': 'ESP32 + MQ-2 siap',
  'Demo mode available': 'Mode demo tersedia',
  'Gas safety operations, engineered for the plant floor.':
    'Operasi keselamatan gas yang dirancang untuk lantai pabrik.',
  'INDUSTRAX is an industrial IoT monitoring platform for combustible gas and smoke sensing. It turns raw MQ-2 telemetry into traceable safety events, accountable operator response and defensible reports — while the device keeps its own local alarm logic.':
    'INDUSTRAX adalah platform pemantauan IoT industri untuk penginderaan gas mudah terbakar dan asap. Platform ini mengubah telemetri MQ-2 mentah menjadi event keselamatan yang dapat dilacak, respons operator yang akuntabel, dan laporan yang dapat dipertanggungjawabkan — sementara perangkat mempertahankan logika alarm lokalnya sendiri.',
  'No hardware required to evaluate': 'Tidak perlu perangkat keras untuk evaluasi',
  'Simulated data explicitly labelled': 'Data simulasi diberi label secara jelas',
  'Org-level isolation': 'Isolasi tingkat organisasi',
  'Command center / demo preview': 'Pusat kendali / pratinjau demo',
  '1 active warning · 1 device offline · monitoring continues':
    '1 peringatan aktif · 1 perangkat offline · pemantauan berlanjut',
  'Line A · raw ADC series': 'Line A · seri ADC mentah',
  Illustrative: 'Ilustratif',
  'Generated by the built-in simulator · not physical hardware':
    'Dihasilkan simulator bawaan · bukan perangkat keras fisik',
  'One control room for the full safety loop.': 'Satu ruang kendali untuk seluruh siklus keselamatan.',
  'Six operational modules, one data model. Built so the demo you evaluate today is the same pipeline the ESP32 will feed tomorrow.':
    'Enam modul operasional, satu model data. Dibangun agar demo yang Anda evaluasi hari ini menggunakan pipeline yang sama dengan yang akan diberi data oleh ESP32 besok.',
  'Honest about what an MQ-2 can and cannot tell you.':
    'Jujur tentang apa yang dapat dan tidak dapat diberitahukan MQ-2 kepada Anda.',
  'Sensor readout contract': 'Kontrak pembacaan sensor',
  'Estimated concentration': 'Perkiraan konsentrasi',
  'ppm disabled until calibrated': 'ppm dinonaktifkan sampai dikalibrasi',
  'The cloud is an observer. The device is the last line of defence.':
    'Cloud adalah pengamat. Perangkat adalah garis pertahanan terakhir.',
  'Network loss must never silence an alarm. Remote control is limited to approved non-safety equipment, and nothing is marked “executed” until the device confirms it.':
    'Kehilangan jaringan tidak boleh membungkam alarm. Kendali jarak jauh terbatas pada peralatan non-keselamatan yang disetujui, dan tidak ada yang ditandai “dijalankan” sampai perangkat mengonfirmasinya.',
  'Fail-safe by design': 'Fail-safe sejak desain',
  'Evaluate the whole platform before the hardware exists.':
    'Evaluasi seluruh platform sebelum perangkat keras tersedia.',
  'A deterministic sensor simulator publishes MQTT telemetry through the same ingestion, threshold, alert, incident and notification pipeline intended for the ESP32. Every generated reading is marked':
    'Simulator sensor deterministik menerbitkan telemetri MQTT melalui pipeline ingesti, ambang, alert, insiden, dan notifikasi yang sama dengan yang ditujukan untuk ESP32. Setiap pembacaan yang dibuat diberi tanda',
  'Open the simulator': 'Buka simulator',
  'Simulation control': 'Kontrol simulasi',
  'Demo only': 'Hanya demo',
  '→ validated → persisted → threshold evaluated → alert raised':
    '→ divalidasi → dipersistenkan → ambang dievaluasi → alert dibuat',
  'Demo and hardware readings share the schema but never share a source label. The interface distinguishes them everywhere.':
    'Pembacaan demo dan perangkat keras menggunakan skema yang sama tetapi tidak pernah berbagi label sumber. Antarmuka membedakannya di semua tempat.',
  'Access control': 'Kontrol akses',
  'Four roles. Clear accountability.': 'Empat peran. Akuntabilitas yang jelas.',
  'Security & deployment': 'Keamanan & deployment',
  'Built for production constraints, not just screenshots.':
    'Dibangun untuk batasan produksi, bukan hanya screenshot.',
  'Ready when you are': 'Siap saat Anda siap',
  'Start with simulated data. Connect the ESP32 later.':
    'Mulai dengan data simulasi. Hubungkan ESP32 nanti.',
  'Create an organization and explore the full safety workflow — or sign in with a seeded role to see the demo workspace immediately.':
    'Buat organisasi dan jelajahi alur keselamatan lengkap — atau masuk dengan peran yang telah disiapkan untuk langsung melihat workspace demo.',
  'Industrial IoT gas monitoring and safety management. Designed for factories, warehouses, workshops, chemical storage and confined-space demonstrations.':
    'Pemantauan gas dan manajemen keselamatan IoT industri. Dirancang untuk pabrik, gudang, bengkel, penyimpanan bahan kimia, dan demonstrasi ruang terbatas.',
  'Operational note': 'Catatan operasional',
  'INDUSTRAX supports safety operations; it is not a certified gas detection system. MQ-2 readings require calibration and validation for the specific installation and target gas.':
    'INDUSTRAX mendukung operasi keselamatan; ini bukan sistem deteksi gas tersertifikasi. Pembacaan MQ-2 memerlukan kalibrasi dan validasi untuk instalasi serta gas target tertentu.',
  'Industrial gas monitoring': 'Pemantauan gas industri',
  'Manage your identity and the account details shown in the organization audit trail.':
    'Kelola identitas dan detail akun yang ditampilkan dalam jejak audit organisasi.',
  'https://…': 'https://…',
  'Industrial IIoT': 'IIoT industri',
  '4 online': '4 online',
  '4 reporting': '4 melapor',
  'under review': 'sedang ditinjau',
  '778 ADC': '778 ADC',
  '2,120 ADC': '2.120 ADC',
  'no heartbeat': 'tidak ada heartbeat',
  'Safety states: safe / warning / danger': 'Status keselamatan: aman / peringatan / bahaya',
  'Cloud-controlled safety shutdowns': 'Shutdown keselamatan yang dikendalikan cloud',
  'Organization isolation at database layer': 'Isolasi organisasi pada lapisan database',
  'Telemetry source labelling': 'Pelabelan sumber telemetri',
  '12-bit · 0–4095': '12-bit · 0–4095',
  'Gas class': 'Kelas gas',
  'Combustible / smoke': 'Mudah terbakar / asap',
  'Sensor status': 'Status sensor',
  'DEMO': 'DEMO',
  'DEMO DEPLOYMENT': 'DEPLOYMENT DEMO',
  'LIVE DEPLOYMENT': 'DEPLOYMENT LIVE',
  'Production Area': 'Area Produksi',
  'Mechanical Workshop': 'Bengkel Mekanik',
  'Chemical Storage': 'Penyimpanan Bahan Kimia',
  'Utility Room': 'Ruang Utilitas',
  'Line A': 'Line A',
  'Chemical store · north wall vent': 'Penyimpanan bahan kimia · ventilasi dinding utara',
  'Line A · extraction hood, 2.4 m': 'Line A · hood ekstraksi, 2,4 m',
  'Utility room · compressor enclosure': 'Ruang utilitas · enclosure kompresor',
  'Warehouse north bay · charging area': 'Bay utara gudang · area pengisian',
  'Workshop · welding bench 2': 'Bengkel · meja las 2',
  'Competition build.': 'Build kompetisi.',
  new: 'baru',
  acknowledged: 'diakui',
  critical: 'kritis',
  warning: 'peringatan',
  safe: 'aman',
  danger: 'bahaya',
  online: 'online',
  degraded: 'menurun',
  unknown: 'tidak diketahui',
  info: 'info',
  calibrated: 'terkalibrasi',
  uncalibrated: 'belum terkalibrasi',
  sent: 'terkirim',
  executed: 'dijalankan',
  failed: 'gagal',
  timed_out: 'timeout',
  'Critical alert. Acknowledge in the Alert Center and verify the area.':
    'Alert kritis. Akui di Pusat Alert dan verifikasi area.',
  'Warning threshold exceeded. Review the reading and device status.':
    'Ambang peringatan terlampaui. Tinjau pembacaan dan status perangkat.',
  'Installation date': 'Tanggal instalasi',
  Code: 'Kode',
  Location: 'Lokasi',
  Role: 'Peran',
  Sensor: 'Sensor',
  Firmware: 'Firmware',
  'Gas, stale-data, sensor-fault and connectivity alerts. Acknowledgment is not resolution, and falling readings never auto-close an incident.':
    'Alert gas, data usang, gangguan sensor, dan konektivitas. Pengakuan bukan penyelesaian, dan pembacaan yang menurun tidak pernah menutup insiden otomatis.',
  'No alerts match these filters': 'Tidak ada alert yang cocok dengan filter ini',
  'Adjust the status, severity or facility filters. Resolved alerts remain available for audit.':
    'Sesuaikan filter status, keparahan, atau fasilitas. Alert yang selesai tetap tersedia untuk audit.',
  'Trend, coverage and incident analysis from stored telemetry. Missing hardware data is left missing rather than invented.':
    'Analisis tren, cakupan, dan insiden dari telemetri tersimpan. Data perangkat keras yang hilang dibiarkan hilang, bukan dibuat-buat.',
  'Peak raw ADC': 'ADC mentah puncak',
  'Telemetry sources': 'Sumber telemetri',
  'Generate clearly labelled telemetry through the same MQTT validation, ingestion, threshold and alert pipeline planned for ESP32 hardware.':
    'Hasilkan telemetri berlabel jelas melalui pipeline validasi MQTT, ingesti, ambang, dan alert yang sama dengan rencana perangkat keras ESP32.',
  'Register ESP32 nodes, assign facilities, configure sensor-specific thresholds and record calibration.':
    'Daftarkan node ESP32, tetapkan fasilitas, konfigurasikan ambang khusus sensor, dan catat kalibrasi.',
  'Raw ADC only — ppm disabled': 'Hanya ADC mentah — ppm dinonaktifkan',
  Facilities: 'Fasilitas',
  'Physical areas that group devices and telemetry. Facility condition reflects the worst active device or alert state.':
    'Area fisik yang mengelompokkan perangkat dan telemetri. Kondisi fasilitas mencerminkan status perangkat aktif atau alert terburuk.',
  'Assign a device to this facility from its configuration to localize telemetry and alerts.':
    'Tetapkan perangkat ke fasilitas ini dari konfigurasinya untuk melokalkan telemetri dan alert.',
  'Raw sensor telemetry, device freshness and gas state across the plant. Charts never fabricate missing samples.':
    'Telemetri sensor mentah, kesegaran perangkat, dan status gas di seluruh pabrik. Grafik tidak pernah mengarang sampel yang hilang.',
  'Register a device or select another facility. The simulator only publishes for registered devices.':
    'Daftarkan perangkat atau pilih fasilitas lain. Simulator hanya menerbitkan data untuk perangkat terdaftar.',
  'Choose how alert and system events reach you. Critical gas alerts remain visible in the application regardless of email preferences.':
    'Pilih cara alert dan event sistem menjangkau Anda. Alert gas kritis tetap terlihat di aplikasi terlepas dari preferensi email.',
  'Generate an auditable monitoring report or print to PDF from the browser. Every figure comes from stored telemetry and event records.':
    'Buat laporan pemantauan yang dapat diaudit atau cetak ke PDF dari browser. Semua angka berasal dari telemetri dan catatan event tersimpan.',
  'Organization defaults, telemetry freshness rules and operational contacts. Device-specific thresholds remain independently configurable.':
    'Default organisasi, aturan kesegaran telemetri, dan kontak operasional. Ambang khusus perangkat tetap dapat dikonfigurasi secara independen.',
  'Organization name': 'Nama organisasi',
  Timezone: 'Zona waktu',
  'Safety contact email': 'Email kontak keselamatan',
  'Organization-scoped access for safety operators, administrators and read-only reviewers.':
    'Akses terbatas organisasi untuk operator keselamatan, administrator, dan peninjau hanya-baca.',
  'Create a strong password': 'Buat kata sandi yang kuat',
  'Repeat password': 'Ulangi kata sandi',
  'Repeat new password': 'Ulangi kata sandi baru',
  'Amara Okafor': 'Amara Okafor',
  'Safety Manager': 'Manajer Keselamatan',
  'Northbridge Industrial Works': 'Northbridge Industrial Works',
  'Line A Gas Monitor': 'Monitor Gas Line A',
  'Chemical Store Monitor': 'Monitor Penyimpanan Bahan Kimia',
  'Warehouse North Monitor': 'Monitor Utara Gudang',
  'Workshop Bench Monitor': 'Monitor Meja Bengkel',
  'Utility Room Monitor': 'Monitor Ruang Utilitas',
  'Command sent': 'Perintah dikirim',
  'Command executed': 'Perintah dijalankan',
  'Command timed out': 'Perintah timeout',
  'Device updated': 'Perangkat diperbarui',
  'Member invited': 'Anggota diundang',
  'Role changed': 'Peran diubah',
  'Sensor fault — ': 'Gangguan sensor — ',
  'Normal': 'Normal',
  'Rising': 'Meningkat',
  'Recovering': 'Memulihkan',
  'Simulation started. Publishing DEMO telemetry.':
    'Simulasi dimulai. Telemetri DEMO sedang diterbitkan.',
  'Simulation paused. Devices will become stale/offline.':
    'Simulasi dijeda. Perangkat akan menjadi usang/offline.',
  'Simulator reset. Scenario values cleared.':
    'Simulator direset. Nilai skenario dihapus.',
  'DEMO simulator initialised. Telemetry is simulated and labelled.':
    'Simulator DEMO diinisialisasi. Telemetri disimulasikan dan diberi label.',
  'Heartbeat received. Existing offline alerts require operator resolution.':
    'Heartbeat diterima. Alert offline yang ada memerlukan penyelesaian operator.',
  'Readings have returned below the warning threshold. Alert remains open pending operator verification.':
    'Pembacaan telah kembali di bawah ambang peringatan. Alert tetap terbuka menunggu verifikasi operator.',
  'The device reported a zero ADC value. The sensing element or ADC wiring may be faulty. Local safety logic is unaffected.':
    'Perangkat melaporkan nilai ADC nol. Elemen sensor atau kabel ADC mungkin bermasalah. Logika keselamatan lokal tidak terpengaruh.',
  'Sensor is uncalibrated; only raw ADC is valid.':
    'Sensor belum terkalibrasi; hanya ADC mentah yang valid.',
  'Sensor is uncalibrated; ppm is not reported.':
    'Sensor belum terkalibrasi; ppm tidak dilaporkan.',
  'Local alarm logic runs independently of the cloud.':
    'Logika alarm lokal berjalan secara independen dari cloud.',
  'The device is reachable but sensor samples are delayed. Treat the last known reading as unreliable.':
    'Perangkat dapat dijangkau tetapi sampel sensor tertunda. Anggap pembacaan terakhir tidak dapat diandalkan.',
  'No sensor reading has been received since the device was registered.':
    'Belum ada pembacaan sensor yang diterima sejak perangkat didaftarkan.',
  'No readings received.': 'Tidak ada pembacaan yang diterima.',
  'Device rejected the command.': 'Perangkat menolak perintah.',
  'Device reported failure.': 'Perangkat melaporkan kegagalan.',
  'Device acknowledged receipt; awaiting execution.':
    'Perangkat mengakui penerimaan; menunggu eksekusi.',
  'Device reported successful execution ({{value}}).':
    'Perangkat melaporkan eksekusi berhasil ({{value}}).',
  'Publish failed before delivery.': 'Publikasi gagal sebelum pengiriman.',
  'Command timed out waiting for device acknowledgment.':
    'Perintah timeout saat menunggu pengakuan perangkat.',
  'Automatic incident created from {{type}} on {{device}}.':
    'Insiden otomatis dibuat dari {{type}} pada {{device}}.',
  'Incident opened': 'Insiden dibuka',
  Assigned: 'Ditetapkan',
  'The device is reachable but sensor samples are delayed.': 'Perangkat dapat dijangkau tetapi sampel sensor tertunda.',
  'Primary assembly line with solvent-based cleaning station.':
    'Jalur perakitan utama dengan stasiun pembersihan berbasis pelarut.',
  'Ventilated storage for approved solvents and process chemicals.':
    'Penyimpanan berventilasi untuk pelarut dan bahan kimia proses yang disetujui.',
  'Finished goods warehouse with battery charging bay.':
    'Gudang barang jadi dengan area pengisian baterai.',
  'Maintenance workshop with welding and cutting operations.':
    'Bengkel pemeliharaan dengan kegiatan pengelasan dan pemotongan.',
  'Boiler and compressor room. Restricted access.':
    'Ruang boiler dan kompresor. Akses terbatas.',
  'Monitors combustible gas and smoke near the solvent cleaning station. Local buzzer and relay interlock operate independently of the cloud.':
    'Memantau gas mudah terbakar dan asap di dekat stasiun pembersihan pelarut. Interlock buzzer dan relay lokal beroperasi secara independen dari cloud.',
  'Calibrated against a reference mixture for this installation. Estimates are indicative and not a replacement for certified detection.':
    'Dikalibrasi terhadap campuran referensi untuk instalasi ini. Estimasi bersifat indikatif dan bukan pengganti deteksi tersertifikasi.',
  'Battery charging bay monitoring. Device currently unreachable.':
    'Pemantauan area pengisian baterai. Perangkat saat ini tidak dapat dijangkau.',
  'Portable bench monitor for hot-work permit supervision.':
    'Monitor meja portabel untuk pengawasan izin kerja panas.',
  'Restricted-area monitor. Telemetry currently delayed.':
    'Monitor area terbatas. Telemetri saat ini tertunda.',
  'No heartbeat received from INDX-ESP32-003 for 47 minutes. Local alarm logic continues to run on the device.':
    'Tidak ada heartbeat dari INDX-ESP32-003 selama 47 menit. Logika alarm lokal terus berjalan di perangkat.',
  'The device heartbeat is current but the last sensor sample is older than the 180s freshness limit.':
    'Heartbeat perangkat masih terbaru, tetapi sampel sensor terakhir lebih lama dari batas kesegaran 180 detik.',
  'Raw reading 2,120 ADC exceeds the device warning threshold of 2,000 ADC. Sensor is uncalibrated; ppm is not reported.':
    'Pembacaan mentah 2.120 ADC melampaui ambang peringatan perangkat sebesar 2.000 ADC. Sensor belum dikalibrasi; ppm tidak dilaporkan.',
  'Raw reading exceeded the 1,500 ADC warning threshold during a drum transfer. Estimated concentration 476 ppm (calibrated approximation).':
    'Pembacaan mentah melampaui ambang peringatan 1.500 ADC saat pemindahan drum. Perkiraan konsentrasi 476 ppm (perkiraan terkalibrasi).',
  'Raw reading 2,860 ADC exceeded the 2,600 ADC danger threshold during line purge. Local alarm and interlock activated independently.':
    'Pembacaan mentah 2.860 ADC melampaui ambang bahaya 2.600 ADC saat purge jalur. Alarm dan interlock lokal aktif secara independen.',
  'Raw reading 1,980 ADC exceeded the 1,800 ADC warning threshold.':
    'Pembacaan mentah 1.980 ADC melampaui ambang peringatan 1.800 ADC.',
  'Diagnostic self-test was not acknowledged within the 30s command window.':
    'Uji mandiri diagnostik tidak diakui dalam jendela perintah 30 detik.',
  'Transfer completed and local extraction confirmed running. Monitoring the trend before resolving.':
    'Pemindahan selesai dan ekstraksi lokal dikonfirmasi berjalan. Tren dipantau sebelum penyelesaian.',
  'Line stopped, area ventilated and verified with handheld detector before restart.':
    'Jalur dihentikan, area diventilasi, dan diverifikasi dengan detektor genggam sebelum dimulai ulang.',
  'Extraction fan verified. Readings returned to baseline.':
    'Kipas ekstraksi diverifikasi. Pembacaan kembali ke baseline.',
  'Solvent vapour release during line purge': 'Pelepasan uap pelarut saat purge jalur',
  'MQ-2 raw reading crossed the danger threshold during a purge cycle. Local alarm operated and the line was stopped by the operator.':
    'Pembacaan mentah MQ-2 melampaui ambang bahaya selama siklus purge. Alarm lokal bekerja dan jalur dihentikan operator.',
  'Area made safe. Handheld detector confirmed clearance before restart. Extraction duct inspected.':
    'Area diamankan. Detektor genggam mengonfirmasi area bersih sebelum dimulai ulang. Saluran ekstraksi diperiksa.',
  'Purge valve sequencing error released vapour into the hood before extraction ramped up.':
    'Kesalahan urutan katup purge melepaskan uap ke hood sebelum ekstraksi meningkat.',
  'Valve timing adjusted by maintenance. Permit checklist updated. Recurrence review scheduled.':
    'Waktu katup disesuaikan oleh pemeliharaan. Daftar periksa izin diperbarui. Tinjauan pengulangan dijadwalkan.',
  'Elevated readings at welding bench': 'Pembacaan meningkat di meja las',
  'Sustained raw ADC increase above the workshop warning threshold during hot-work activity. Under investigation.':
    'Peningkatan ADC mentah yang menetap di atas ambang peringatan bengkel selama aktivitas kerja panas. Sedang diselidiki.',
  'Checking local extraction and hot-work permit. Sensor is uncalibrated; raw ADC is the only valid signal.':
    'Memeriksa ekstraksi lokal dan izin kerja panas. Sensor belum dikalibrasi; ADC mentah adalah satu-satunya sinyal yang valid.',
  'Drum transfer vapour spike': 'Lonjakan uap saat pemindahan drum',
  'Short vapour spike during an approved solvent transfer. Extraction verified, readings returning to baseline.':
    'Lonjakan uap singkat saat pemindahan pelarut yang disetujui. Ekstraksi diverifikasi, pembacaan kembali ke baseline.',
  'Transfer completed. Calibrated estimate peaked at 476 ppm, below the 800 ppm danger threshold.':
    'Pemindahan selesai. Estimasi terkalibrasi mencapai puncak 476 ppm, di bawah ambang bahaya 800 ppm.',
  'Expected transient during open drum transfer.':
    'Transien yang diharapkan saat pemindahan drum terbuka.',
  'Transfer procedure reaffirmed; lid kept closed between decants.':
    'Prosedur pemindahan ditegaskan kembali; tutup dijaga tertutup di antara penuangan.',
  'Line stopped and local extraction verified.': 'Jalur dihentikan dan ekstraksi lokal diverifikasi.',
  'Clearance verified with handheld detector. Root cause documented.':
    'Kondisi bersih diverifikasi dengan detektor genggam. Akar penyebab didokumentasikan.',
  'Gas warning alert created for INDX-ESP32-004.':
    'Alert peringatan gas dibuat untuk INDX-ESP32-004.',
  'Incident assigned to control room operator.':
    'Insiden ditetapkan kepada operator ruang kontrol.',
  'Warning threshold exceeded.': 'Ambang peringatan terlampaui.',
  'Transfer complete, extraction verified.': 'Pemindahan selesai, ekstraksi diverifikasi.',
  'Command timed out before device acknowledgment.':
    'Perintah timeout sebelum pengakuan perangkat.',
  'Gas warning at Workshop Bench Monitor': 'Peringatan gas di Workshop Bench Monitor',
  'Raw ADC 2,120 exceeded the 2,000 warning threshold.':
    'ADC mentah 2.120 melampaui ambang peringatan 2.000.',
  'Incident INC-2026-0151 opened': 'Insiden INC-2026-0151 dibuka',
  'Assigned to control room for investigation.': 'Ditetapkan ke ruang kontrol untuk penyelidikan.',
  'INDX-ESP32-003 went offline': 'INDX-ESP32-003 menjadi offline',
  'No heartbeat for 47 minutes.': 'Tidak ada heartbeat selama 47 menit.',
  'Auxiliary fan set to OFF': 'Kipas bantu diatur ke OFF',
  'INDX-ESP32-001 acknowledged and executed the command.':
    'INDX-ESP32-001 mengakui dan menjalankan perintah.',
  'Gas warning resolved at Line A': 'Peringatan gas di Line A diselesaikan',
  'Extraction verified, readings returned to baseline.':
    'Ekstraksi diverifikasi, pembacaan kembali ke baseline.',
  'Self-test command timed out': 'Perintah uji mandiri timeout',
  'INDX-ESP32-003 did not acknowledge within 30s.':
    'INDX-ESP32-003 tidak mengakui dalam 30 detik.',
  'Sofia Alvarez invited as Viewer': 'Sofia Alvarez diundang sebagai Viewer',
  'Pending acceptance of email invitation.': 'Menunggu penerimaan undangan email.',
  'Calibration recorded for Chemical Store Monitor':
    'Kalibrasi dicatat untuk Chemical Store Monitor',
  'Reference 1,000 ppm at 2,400 ADC. Calibration valid for this installation.':
    'Referensi 1.000 ppm pada 2.400 ADC. Kalibrasi valid untuk instalasi ini.',
  'Facility updated — Mechanical Workshop': 'Fasilitas diperbarui — Mechanical Workshop',
  'Hot-work monitoring notes updated.': 'Catatan pemantauan kerja panas diperbarui.',
  'Demo telemetry pipeline active': 'Pipeline telemetri demo aktif',
  'Simulated readings are labelled DEMO and use the production ingestion path.':
    'Pembacaan simulasi diberi label DEMO dan menggunakan jalur ingesti produksi.',
  'Raw ADC 2,120 above the 2,000 warning threshold. Uncalibrated sensor.':
    'ADC mentah 2.120 di atas ambang peringatan 2.000. Sensor belum dikalibrasi.',
  'INDX-ESP32-003 is offline': 'INDX-ESP32-003 sedang offline',
  'No heartbeat for 47 minutes. Local alarm logic continues on the device.':
    'Tidak ada heartbeat selama 47 menit. Logika alarm lokal terus berjalan di perangkat.',
  'Auxiliary fan command executed': 'Perintah kipas bantu dijalankan',
  'INDX-ESP32-001 acknowledged and executed SET_AUX_FAN_STATE OFF.':
    'INDX-ESP32-001 mengakui dan menjalankan SET_AUX_FAN_STATE OFF.',
  'Critical gas alert resolved': 'Alert gas kritis diselesaikan',
  'Line A Gas Monitor returned below threshold. Incident INC-2026-0142 closed.':
    'Line A Gas Monitor kembali di bawah ambang. Insiden INC-2026-0142 ditutup.',
  'Demo workspace loaded': 'Workspace demo dimuat',
  'You are viewing simulated telemetry. No physical hardware is connected.':
    'Anda sedang melihat telemetri simulasi. Tidak ada perangkat keras fisik yang terhubung.',
  '≈ {{voltage}} across reporting devices': '≈ {{voltage}} pada perangkat yang melapor',
  'Avg raw ADC': 'Rata-rata ADC mentah',
  'Open incidents': 'Insiden terbuka',
  'MQ-2 responds to multiple gases and smoke. It does not identify individual gases or provide accurate ppm without calibration against a reference instrument and controlled gas mixtures.':
    'MQ-2 merespons berbagai gas dan asap. Sensor ini tidak mengidentifikasi gas secara individual atau memberikan ppm akurat tanpa kalibrasi terhadap instrumen referensi dan campuran gas terkontrol.',
  'Industrial command center': 'Pusat kendali industri',
  'Facility condition, live raw ADC, device availability, active warnings and critical incidents in a single operational view.':
    'Kondisi fasilitas, ADC mentah live, ketersediaan perangkat, peringatan aktif, dan insiden kritis dalam satu tampilan operasional.',
  'Real-time gas monitoring': 'Pemantauan gas real-time',
  'Stream MQ-2 telemetry with freshness checks, threshold evaluation, calibrated estimates and explicit sensor health.':
    'Alirkan telemetri MQ-2 dengan pemeriksaan kesegaran, evaluasi ambang, estimasi terkalibrasi, dan kesehatan sensor yang jelas.',
  'Safety alert engine': 'Mesin alert keselamatan',
  'Separate gas, stale-data, sensor-fault and connectivity alerts. Manual acknowledgment and resolution — no silent auto-closing.':
    'Pisahkan alert gas, data usang, gangguan sensor, dan konektivitas. Pengakuan dan penyelesaian manual — tidak ada penutupan otomatis diam-diam.',
  'Device lifecycle': 'Siklus hidup perangkat',
  'Register ESP32 nodes, assign facilities, set per-sensor thresholds, record calibration and inspect telemetry history.':
    'Daftarkan node ESP32, tetapkan fasilitas, atur ambang per sensor, catat kalibrasi, dan periksa riwayat telemetri.',
  'Command approved non-safety actuators through the backend with confirmation, timeouts, acknowledgments and audit logs.':
    'Kendalikan aktuator non-keselamatan yang disetujui melalui backend dengan konfirmasi, timeout, pengakuan, dan log audit.',
  'Analytics & evidence': 'Analitik & bukti',
  'Trend analysis, alert frequency, telemetry coverage, CSV extracts and printable incident-ready PDF reports.':
    'Analisis tren, frekuensi alert, cakupan telemetri, ekstrak CSV, dan laporan PDF siap insiden yang dapat dicetak.',
  'ESP32 + MQ-2': 'ESP32 + MQ-2',
  'Samples raw ADC locally. Runs its own buzzer/relay safety logic without the cloud.':
    'Mengambil sampel ADC mentah secara lokal. Menjalankan logika keselamatan buzzer/relay sendiri tanpa cloud.',
  'Authenticated subscriber validates payloads, rejects replays and writes to Postgres.':
    'Subscriber terautentikasi memvalidasi payload, menolak replay, dan menulis ke Postgres.',
  'Applies per-device thresholds, raises alerts, opens incidents and notifies on-call roles.':
    'Menerapkan ambang per perangkat, membuat alert, membuka insiden, dan memberi tahu peran on-call.',
  'Operator response': 'Respons operator',
  'Acknowledges with a note, verifies the area, resolves the alert and documents the incident.':
    'Mengakui dengan catatan, memverifikasi area, menyelesaikan alert, dan mendokumentasikan insiden.',
  'Normal operation': 'Operasi normal',
  'Gradual rise': 'Kenaikan bertahap',
  'Warning threshold': 'Ambang peringatan',
  'Danger threshold': 'Ambang bahaya',
  'Recovery to baseline': 'Pemulihan ke baseline',
  'Device disconnect': 'Perangkat terputus',
  'Raw ADC is the primary record': 'ADC mentah adalah catatan utama',
  'Every reading stores the 0–4095 ADC value, voltage, timestamp, source and calibration state.':
    'Setiap pembacaan menyimpan nilai ADC 0–4095, tegangan, stempel waktu, sumber, dan status kalibrasi.',
  'Calibration is explicit, not implied': 'Kalibrasi harus eksplisit, bukan tersirat',
  'ppm estimates appear only after a clean-air and reference-concentration calibration is recorded.':
    'Estimasi ppm hanya muncul setelah kalibrasi udara bersih dan konsentrasi referensi dicatat.',
  'Thresholds are per device': 'Ambang berlaku per perangkat',
  'Warning and danger limits are configured for the installation — never universal “safe ppm” claims.':
    'Batas peringatan dan bahaya dikonfigurasi untuk instalasi — tidak pernah berupa klaim “ppm aman” universal.',
  'Local alarms remain independent': 'Alarm lokal tetap independen',
  'Buzzer, relay and interlock logic run on the ESP32. Cloud outage does not disable them.':
    'Logika buzzer, relay, dan interlock berjalan di ESP32. Gangguan cloud tidak menonaktifkannya.',
  'No cloud emergency shutdown': 'Tidak ada shutdown darurat dari cloud',
  'Fire protection, safety ventilation and emergency alarms are explicitly outside remote control.':
    'Proteksi kebakaran, ventilasi keselamatan, dan alarm darurat secara eksplisit berada di luar kendali jarak jauh.',
  'Manual resolution only': 'Hanya penyelesaian manual',
  'A falling reading does not close an incident. Operators verify, document and resolve.':
    'Pembacaan yang menurun tidak menutup insiden. Operator memverifikasi, mendokumentasikan, dan menyelesaikannya.',
  'Run normal profile': 'Jalankan profil normal',
  'Ramp to warning': 'Naikkan ke peringatan',
  'Trigger danger state': 'Picu kondisi bahaya',
  'Disconnect device': 'Putuskan perangkat',
  'Platform administration and support access': 'Administrasi platform dan akses dukungan',
  'Facilities, devices, thresholds, team, simulator': 'Fasilitas, perangkat, ambang, tim, simulator',
  'Monitor, acknowledge, resolve, approved commands': 'Pantau, akui, selesaikan, perintah yang disetujui',
  'Read-only dashboards, analytics and reports': 'Dashboard, analitik, dan laporan hanya-baca',
  'Postgres + RLS': 'Postgres + RLS',
  'Organization membership verified in policy, not only in React.':
    'Keanggotaan organisasi diverifikasi dalam policy, bukan hanya di React.',
  'Separated IoT layer': 'Lapisan IoT terpisah',
  'MQTT adapter, validation and ingestion isolated from UI code.':
    'Adapter MQTT, validasi, dan ingesti diisolasi dari kode UI.',
  'Server-held secrets': 'Secret disimpan di server',
  'Broker credentials and service keys never reach the browser.':
    'Kredensial broker dan service key tidak pernah sampai ke browser.',
  'Realtime pipeline': 'Pipeline real-time',
  'Supabase Realtime for cloud, local event bus for offline demo.':
    'Supabase Realtime untuk cloud, event bus lokal untuk demo offline.',
  'Evidence exports': 'Ekspor bukti',
  'CSV data extracts and printable report generation.':
    'Ekstrak data CSV dan pembuatan laporan yang dapat dicetak.',
  'Audit trail': 'Jejak audit',
  'Commands, acknowledgments, alerts and operator notes recorded.':
    'Perintah, pengakuan, alert, dan catatan operator dicatat.',
  'The interface hit an unexpected error. Safety monitoring on the device is unaffected. The error was logged to the browser console.':
    'Antarmuka mengalami kesalahan tak terduga. Pemantauan keselamatan pada perangkat tidak terpengaruh. Kesalahan dicatat di konsol browser.',
  'Try again': 'Coba lagi',
  'Reload workspace': 'Muat ulang workspace',
}

interface LanguageContextValue {
  language: Language
  setLanguage: (language: Language) => void
  t: (key: string, values?: Record<string, string | number>) => string
}

const LanguageContext = createContext<LanguageContextValue | null>(null)

function initialLanguage(): Language {
  if (typeof window === 'undefined') return 'en'
  const saved = window.localStorage.getItem(STORAGE_KEY)
  if (saved === 'id' || saved === 'en') return saved
  return navigator.language.toLowerCase().startsWith('id') ? 'id' : 'en'
}

function interpolate(value: string, values?: Record<string, string | number>) {
  if (!values) return value
  return value.replace(/\{\{(\w+)\}\}/g, (_, key: string) => String(values[key] ?? ''))
}

function translateDynamic(key: string): string {
  if (key === 'just now') return 'baru saja'
  if (key === 'never') return 'tidak pernah'
  if (key === 'Today') return 'Hari ini'
  if (key === 'Yesterday') return 'Kemarin'

  const seconds = key.match(/^(\d+)s ago$/)
  if (seconds) return `${seconds[1]} detik lalu`

  const countLabel = key.match(/^(\d+)\s+(second|seconds|minute|minutes|hour|hours|day|days|week|weeks|month|months|year|years|sample|samples|alert|alerts|device|devices|event|events|day view)$/)
  if (countLabel) {
    const units: Record<string, string> = {
      second: 'detik',
      seconds: 'detik',
      minute: 'menit',
      minutes: 'menit',
      hour: 'jam',
      hours: 'jam',
      day: 'hari',
      days: 'hari',
      week: 'minggu',
      weeks: 'minggu',
      month: 'bulan',
      months: 'bulan',
      year: 'tahun',
      years: 'tahun',
      sample: 'sampel',
      samples: 'sampel',
      alert: 'alert',
      alerts: 'alert',
      device: 'perangkat',
      devices: 'perangkat',
      event: 'event',
      events: 'event',
      'day view': 'hari',
    }
    return `${countLabel[1]} ${units[countLabel[2]]}`
  }

  const relative = key.match(/^(\d+)\s+(second|seconds|minute|minutes|hour|hours|day|days|week|weeks|month|months|year|years) ago$/)
  if (relative) {
    const units: Record<string, string> = {
      second: 'detik',
      seconds: 'detik',
      minute: 'menit',
      minutes: 'menit',
      hour: 'jam',
      hours: 'jam',
      day: 'hari',
      days: 'hari',
      week: 'minggu',
      weeks: 'minggu',
      month: 'bulan',
      months: 'bulan',
      year: 'tahun',
      years: 'tahun',
    }
    return `${relative[1]} ${units[relative[2]]} lalu`
  }

  const voltage = key.match(/^≈ (.+) across reporting devices$/)
  if (voltage) return `≈ ${voltage[1]} pada perangkat yang melapor`

  const criticalReason = key.match(/^(\d+) critical alert(?:s)? require immediate attention\.$/)
  if (criticalReason) return `${criticalReason[1]} alert kritis memerlukan perhatian segera.`

  const warningReason = key.match(
    /^(\d+) active warning(?:s)? · (\d+) device(?:s)? offline\. Monitoring continues\.$/,
  )
  if (warningReason) {
    return `${warningReason[1]} peringatan aktif · ${warningReason[2]} perangkat offline. Pemantauan berlanjut.`
  }

  if (key === 'No devices registered in this organization yet.') {
    return 'Belum ada perangkat yang terdaftar di organisasi ini.'
  }
  if (key === 'All monitored devices report readings below configured thresholds.') {
    return 'Semua perangkat yang dipantau melaporkan pembacaan di bawah ambang yang dikonfigurasi.'
  }

  const heartbeat = key.match(/^No heartbeat for (\d+)s$/)
  if (heartbeat) return `Tidak ada heartbeat selama ${heartbeat[1]} detik`
  if (key === 'No heartbeat received yet') return 'Belum ada heartbeat yang diterima'
  if (key === 'Device is registered but has not published a reading.') {
    return 'Perangkat terdaftar tetapi belum menerbitkan pembacaan.'
  }
  const stale = key.match(/^Last sample is (\d+)s old \(limit (\d+)s\)\.$/)
  if (stale) return `Sampel terakhir berusia ${stale[1]} detik (batas ${stale[2]} detik).`
  if (key === 'Raw ADC is valid. ppm estimation is disabled until calibration is recorded.') {
    return 'ADC mentah valid. Estimasi ppm dinonaktifkan sampai kalibrasi dicatat.'
  }
  if (key === 'Telemetry is current and calibrated.') {
    return 'Telemetri terbaru dan terkalibrasi.'
  }

  const queued = key.match(/^Command (.+) queued by (.+)\.$/)
  if (queued) return `Perintah ${queued[1]} diantrekan oleh ${queued[2]}.`
  const published = key.match(/^Published to (.+)\.$/)
  if (published) return `Dipublikasikan ke ${published[1]}.`
  const execution = key.match(/^Device acknowledged and reported execution \((.+)\)\.$/)
  if (execution) return `Perangkat mengakui dan melaporkan eksekusi (${execution[1]}).`

  const simulationSpeed = key.match(/^Simulation speed set to ([\d.]+)×\.$/)
  if (simulationSpeed) return `Kecepatan simulasi diatur ke ${simulationSpeed[1]}×.`

  const scenario = key.match(/^([^:]+): (Normal|Rising|Warning|Danger|Recovering|Offline|Stale telemetry) scenario activated\.$/)
  if (scenario) {
    const labels: Record<string, string> = {
      Normal: 'Normal',
      Rising: 'Meningkat',
      Warning: 'Peringatan',
      Danger: 'Bahaya',
      Recovering: 'Memulihkan',
      Offline: 'Offline',
      'Stale telemetry': 'Telemetri usang',
    }
    return `${scenario[1]}: skenario ${labels[scenario[2]]} diaktifkan.`
  }

  const rawThreshold = key.match(
    /^Raw reading ([\d,]+) ADC exceeded the (danger|warning) threshold of ([\d,]+) ADC\. (.+)$/,
  )
  if (rawThreshold) {
    const tail = rawThreshold[4]
    const calibrated = tail.match(/^Calibrated estimate (\d+) ppm\.? ?(.*)$/)
    const tailId: string = calibrated
      ? `Estimasi terkalibrasi ${calibrated[1]} ppm. ${calibrated[2]}`.trim()
      : tail === 'Sensor is uncalibrated; only raw ADC is valid. Local alarm logic runs independently of the cloud.'
        ? 'Sensor belum terkalibrasi; hanya ADC mentah yang valid. Logika alarm lokal berjalan secara independen dari cloud.'
        : tail === 'Sensor is uncalibrated; ppm is not reported.'
          ? 'Sensor belum terkalibrasi; ppm tidak dilaporkan.'
          : ID_TRANSLATIONS[tail] ?? translateDynamic(tail)
    return `Pembacaan mentah ${rawThreshold[1]} ADC melampaui ambang ${rawThreshold[2] === 'danger' ? 'bahaya' : 'peringatan'} sebesar ${rawThreshold[3]} ADC. ${tailId}`.trim()
  }

  const heartbeatAlert = key.match(
    /^No heartbeat from ([^ ]+) for (\d+)s \(limit (\d+)s\)\. Local alarm logic continues to operate on the device\.$/,
  )
  if (heartbeatAlert) {
    return `Tidak ada heartbeat dari ${heartbeatAlert[1]} selama ${heartbeatAlert[2]} detik (batas ${heartbeatAlert[3]} detik). Logika alarm lokal terus beroperasi di perangkat.`
  }

  const staleSample = key.match(
    /^Last sample is (\d+)s old, above the (\d+)s freshness limit\. Heartbeat is current\.$/,
  )
  if (staleSample) {
    return `Sampel terakhir berusia ${staleSample[1]} detik, di atas batas kesegaran ${staleSample[2]} detik. Heartbeat masih terbaru.`
  }

  const lastReading = key.match(/^Last reading (\d+)s old\.$/)
  if (lastReading) return `Pembacaan terakhir berusia ${lastReading[1]} detik.`

  const commandTimeout = key.match(
    /^([^ ]+) was not acknowledged within (\d+)s\. The device may be offline or the actuator unavailable\.$/,
  )
  if (commandTimeout) {
    return `${commandTimeout[1]} tidak diakui dalam ${commandTimeout[2]} detik. Perangkat mungkin offline atau aktuator tidak tersedia.`
  }

  const commandNotAcknowledged = key.match(/^([^ ]+) was not acknowledged by the device\.$/)
  if (commandNotAcknowledged) return `${commandNotAcknowledged[1]} tidak diakui oleh perangkat.`

  const statusChanged = key.match(/^Status changed to (Open|Investigating|Resolved)$/)
  if (statusChanged) {
    const statusLabels: Record<string, string> = {
      Open: 'Terbuka',
      Investigating: 'Diselidiki',
      Resolved: 'Selesai',
    }
    return `Status diubah menjadi ${statusLabels[statusChanged[1]]}.`
  }

  const reconnect = key.match(/^(.+) reconnected$/)
  if (reconnect) return `${ID_TRANSLATIONS[reconnect[1]] ?? translateDynamic(reconnect[1])} tersambung kembali`

  const heartbeatRecovered = key.match(
    /^([^ ]+) is publishing heartbeats again\. The previous offline alert remains open for review\.$/,
  )
  if (heartbeatRecovered) {
    return `${heartbeatRecovered[1]} kembali menerbitkan heartbeat. Alert offline sebelumnya tetap terbuka untuk ditinjau.`
  }

  const confirmed = key.match(/^([^ ]+) confirmed (.+)\.$/)
  if (confirmed) return `${confirmed[1]} mengonfirmasi ${confirmed[2]}.`

  const applied = key.match(/^([^ ]+) applied locally \((.+)\)\.$/)
  if (applied) return `${applied[1]} diterapkan secara lokal (${applied[2]}).`

  const deletedReadings = key.match(/^([^ ]+) and its stored (readings|telemetry) were deleted\.$/)
  if (deletedReadings) {
    return `${deletedReadings[1]} dan ${deletedReadings[2] === 'readings' ? 'pembacaan' : 'telemetri'} tersimpannya telah dihapus.`
  }

  const addedDevice = key.match(/^([^ ]+) added\. Awaiting first heartbeat before it is treated as online\.$/)
  if (addedDevice) return `${addedDevice[1]} ditambahkan. Menunggu heartbeat pertama sebelum dianggap online.`

  const codeChange = key.match(/^Code ([A-Za-z0-9-]+)\.$/)
  if (codeChange) return `Kode ${codeChange[1]}.`

  const facilityCode = key.match(/^Code ([A-Za-z0-9-]+)\. Devices can now be assigned to this area\.$/)
  if (facilityCode) return `Kode ${facilityCode[1]}. Perangkat kini dapat ditetapkan ke area ini.`

  const roleDetail = key.match(/^(.+) → (.+)\.$/)
  if (roleDetail) {
    const left: string = ID_TRANSLATIONS[roleDetail[1]] ?? translateDynamic(roleDetail[1])
    const right: string = ID_TRANSLATIONS[roleDetail[2]] ?? translateDynamic(roleDetail[2])
    return `${left} → ${right}.`
  }

  const invited = key.match(/^([^ ]+) invited as (.+)\.$/)
  if (invited) return `${invited[1]} diundang sebagai ${ID_TRANSLATIONS[invited[2]] ?? translateDynamic(invited[2])}.`

  const noLongerAccess = key.match(/^([^ ]+) no longer has access to this organization\.$/)
  if (noLongerAccess) return `${noLongerAccess[1]} tidak lagi memiliki akses ke organisasi ini.`

  const defaults = key.match(
    /^Defaults (\d+)\/(\d+) ADC · stale (\d+)s · offline (\d+)s\.$/,
  )
  if (defaults) {
    return `Default ${defaults[1]}/${defaults[2]} ADC · usang ${defaults[3]} detik · offline ${defaults[4]} detik.`
  }

  const delivery = key.match(/^(Email|In-app only) delivery · (.+) digest\.$/)
  if (delivery) {
    const channel = delivery[1] === 'Email' ? 'Email' : 'Dalam aplikasi saja'
    const digest: string = ID_TRANSLATIONS[delivery[2]] ?? translateDynamic(delivery[2])
    return `Pengiriman ${channel} · ringkasan ${digest}.`
  }

  const compound = key.match(/^(.+?) · (.+)$/)
  if (compound) {
    const left: string = ID_TRANSLATIONS[compound[1]] ?? translateDynamic(compound[1])
    const right: string = ID_TRANSLATIONS[compound[2]] ?? translateDynamic(compound[2])
    return `${left} · ${right}`
  }

  const prefixes: Array<[string, string]> = [
    ['Gas warning — ', 'Peringatan gas — '],
    ['Gas danger — ', 'Bahaya gas — '],
    ['Critical gas alert — ', 'Alert gas kritis — '],
    ['Stale telemetry — ', 'Telemetri usang — '],
    ['Device offline — ', 'Perangkat offline — '],
    ['Device recovered — ', 'Perangkat pulih — '],
    ['Sensor fault — ', 'Gangguan sensor — '],
    ['Alert resolved — ', 'Alert diselesaikan — '],
    ['Alert acknowledged — ', 'Alert diakui — '],
    ['Incident resolved — ', 'Insiden diselesaikan — '],
    ['Incident updated — ', 'Insiden diperbarui — '],
    ['Incident notes updated — ', 'Catatan insiden diperbarui — '],
    ['Command timed out — ', 'Perintah timeout — '],
    ['Command executed — ', 'Perintah dijalankan — '],
    ['Command sent — ', 'Perintah dikirim — '],
    ['Command failed — ', 'Perintah gagal — '],
    ['Calibration cleared — ', 'Kalibrasi dihapus — '],
    ['Calibration recorded — ', 'Kalibrasi dicatat — '],
    ['Device updated — ', 'Perangkat diperbarui — '],
    ['Device registered — ', 'Perangkat terdaftar — '],
    ['Device removed — ', 'Perangkat dihapus — '],
    ['Facility updated — ', 'Fasilitas diperbarui — '],
    ['Facility created — ', 'Fasilitas dibuat — '],
    ['Facility removed — ', 'Fasilitas dihapus — '],
    ['Member invited — ', 'Anggota diundang — '],
    ['Member removed — ', 'Anggota dihapus — '],
    ['Role changed — ', 'Peran diubah — '],
  ]
  for (const [source, translated] of prefixes) {
    if (key.startsWith(source)) {
      const suffix = key.slice(source.length)
      return `${translated}${ID_TRANSLATIONS[suffix] ?? translateDynamic(suffix)}`
    }
  }

  return key
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(initialLanguage)

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next)
    if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEY, next)
  }, [])

  const t = useCallback(
    (key: string, values?: Record<string, string | number>) =>
      interpolate(language === 'id' ? ID_TRANSLATIONS[key] ?? translateDynamic(key) : key, values),
    [language],
  )

  useEffect(() => {
    document.documentElement.lang = language === 'id' ? 'id' : 'en'
  }, [language])

  const value = useMemo(() => ({ language, setLanguage, t }), [language, setLanguage, t])
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) throw new Error('useLanguage must be used inside LanguageProvider')
  return context
}
