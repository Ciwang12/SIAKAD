import { useState, useEffect, useRef } from 'react';
import api from '../services/api';

const Raport = () => {
  const [kelas, setKelas] = useState([]);
  const [tahunAjaran, setTahunAjaran] = useState([]);
  const [siswa, setSiswa] = useState([]);
  const [selectedSiswa, setSelectedSiswa] = useState(null);
  const [raportData, setRaportData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showPrint, setShowPrint] = useState(false);
  const printRef = useRef(null);

  const [filter, setFilter] = useState({
    kelas_id: '',
    tahun_ajaran_id: ''
  });

  useEffect(() => {
    fetchKelas();
    fetchTahunAjaran();
  }, []);

  useEffect(() => {
    if (filter.kelas_id) {
      fetchSiswa();
    }
  }, [filter.kelas_id]);

  const fetchKelas = async () => {
    try {
      const res = await api.get('/kelas');
      setKelas(res.data);
    } catch (err) {
      console.error('Error fetching kelas:', err);
    }
  };

  const fetchTahunAjaran = async () => {
    try {
      const res = await api.get('/tahun-ajaran');
      setTahunAjaran(res.data);
      const active = res.data.find(t => t.is_active);
      if (active) {
        setFilter(f => ({ ...f, tahun_ajaran_id: active.id.toString() }));
      }
    } catch (err) {
      console.error('Error fetching tahun ajaran:', err);
    }
  };

  const fetchSiswa = async () => {
    try {
      const res = await api.get(`/siswa?kelas_id=${filter.kelas_id}&limit=100`);
      setSiswa(res.data.data || []);
    } catch (err) {
      console.error('Error fetching siswa:', err);
    }
  };

  const fetchRaport = async (siswaId) => {
    if (!filter.tahun_ajaran_id) {
      alert('Pilih tahun ajaran terlebih dahulu');
      return;
    }

    try {
      setLoading(true);
      const res = await api.get(`/raport/${siswaId}?tahun_ajaran_id=${filter.tahun_ajaran_id}`);
      setRaportData(res.data);
      setSelectedSiswa(siswa.find(s => s.id === siswaId));
    } catch (err) {
      console.error('Error fetching raport:', err);
      alert('Gagal mengambil data raport');
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    setShowPrint(true);
    setTimeout(() => {
      window.print();
    }, 100);
  };

  const handleDownloadDocx = async () => {
    if (!selectedSiswa || !filter.tahun_ajaran_id) {
      alert('Pilih siswa dan tahun ajaran terlebih dahulu');
      return;
    }

    try {
      const response = await api.get(`/raport/${selectedSiswa.id}/download?tahun_ajaran_id=${filter.tahun_ajaran_id}`, {
        responseType: 'blob'
      });
      
      // Create download link
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Raport_${selectedSiswa.nama.replace(/\s+/g, '_')}.docx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error downloading raport:', err);
      alert('Gagal mengunduh raport');
    }
  };

  // Group nilai by kelompok
  const groupedNilai = raportData?.nilai?.reduce((acc, n) => {
    const kelompok = n.kelompok || 'Lainnya';
    if (!acc[kelompok]) acc[kelompok] = [];
    acc[kelompok].push(n);
    return acc;
  }, {}) || {};

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header - hidden during print */}
      <div className="print:hidden">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-800">Raport Siswa</h1>
        <p className="text-sm sm:text-base text-gray-500">Lihat dan cetak raport siswa</p>
      </div>

      {/* Filter - hidden during print */}
      <div className="bg-white rounded-lg shadow-sm p-4 sm:p-6 print:hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Kelas</label>
            <select
              value={filter.kelas_id}
              onChange={(e) => {
                setFilter({ ...filter, kelas_id: e.target.value });
                setRaportData(null);
                setSelectedSiswa(null);
              }}
              className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Pilih Kelas</option>
              {kelas.map(k => (
                <option key={k.id} value={k.id}>{k.nama_kelas}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tahun Ajaran</label>
            <select
              value={filter.tahun_ajaran_id}
              onChange={(e) => {
                setFilter({ ...filter, tahun_ajaran_id: e.target.value });
                setRaportData(null);
              }}
              className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Pilih Tahun Ajaran</option>
              {tahunAjaran.map(t => (
                <option key={t.id} value={t.id}>
                  {t.tahun} - Semester {t.semester} {t.is_active && '(Aktif)'}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Siswa List - hidden during print */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden print:hidden">
          <div className="p-4 border-b border-gray-200">
            <h2 className="font-semibold text-gray-800">Daftar Siswa</h2>
          </div>
          <div className="max-h-[500px] overflow-y-auto">
            {!filter.kelas_id ? (
              <p className="p-4 text-center text-gray-500">Pilih kelas terlebih dahulu</p>
            ) : siswa.length === 0 ? (
              <p className="p-4 text-center text-gray-500">Tidak ada siswa</p>
            ) : (
              <div className="divide-y divide-gray-100">
                {siswa.map(s => (
                  <button
                    key={s.id}
                    onClick={() => fetchRaport(s.id)}
                    className={`w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors ${
                      selectedSiswa?.id === s.id ? 'bg-blue-50 border-l-4 border-blue-500' : ''
                    }`}
                  >
                    <div className="font-medium text-gray-900">{s.nama}</div>
                    <div className="text-sm text-gray-500">{s.nis}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Raport Preview */}
        <div className="lg:col-span-2">
          {loading ? (
            <div className="bg-white rounded-lg shadow-sm p-12 flex items-center justify-center print:hidden">
              <div className="animate-spin rounded-full h-8 w-8 border-4 border-blue-500 border-t-transparent"></div>
            </div>
          ) : !raportData ? (
            <div className="bg-white rounded-lg shadow-sm p-12 text-center text-gray-500 print:hidden">
              Pilih siswa untuk melihat raport
            </div>
          ) : (
            <div ref={printRef} className="bg-white rounded-lg shadow-sm overflow-hidden print:shadow-none print:rounded-none">
              {/* Print Button - hidden during print */}
              <div className="p-4 border-b border-gray-200 flex justify-end gap-2 print:hidden">
                <button
                  onClick={handleDownloadDocx}
                  className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 flex items-center gap-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  Download DOCX
                </button>
                <button
                  onClick={handlePrint}
                  className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 flex items-center gap-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                  </svg>
                  Cetak Raport
                </button>
              </div>

              {/* Raport Content */}
              <div className="p-8">
                {/* Header */}
                <div className="text-center border-b-2 border-gray-800 pb-4 mb-6">
                  <h1 className="text-xl font-bold">LAPORAN HASIL BELAJAR PESERTA DIDIK</h1>
                  <h2 className="text-lg font-semibold mt-1">{raportData.sekolah?.nama || 'SMA'}</h2>
                  <p className="text-sm text-gray-600 mt-1">
                    {raportData.sekolah?.alamat || '-'}
                  </p>
                </div>

                {/* Student Info */}
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div>
                    <table className="text-sm">
                      <tbody>
                        <tr>
                          <td className="pr-4 py-1">Nama Peserta Didik</td>
                          <td className="py-1">: <strong>{raportData.siswa?.nama}</strong></td>
                        </tr>
                        <tr>
                          <td className="pr-4 py-1">NIS / NISN</td>
                          <td className="py-1">: {raportData.siswa?.nis} / {raportData.siswa?.nisn || '-'}</td>
                        </tr>
                        <tr>
                          <td className="pr-4 py-1">Kelas</td>
                          <td className="py-1">: {raportData.siswa?.nama_kelas}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <div>
                    <table className="text-sm">
                      <tbody>
                        <tr>
                          <td className="pr-4 py-1">Semester</td>
                          <td className="py-1">: {raportData.tahun_ajaran?.semester}</td>
                        </tr>
                        <tr>
                          <td className="pr-4 py-1">Tahun Pelajaran</td>
                          <td className="py-1">: {raportData.tahun_ajaran?.tahun}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Nilai Table */}
                <div className="mb-6">
                  <h3 className="font-semibold mb-3">A. CAPAIAN HASIL BELAJAR</h3>
                  <table className="w-full border border-gray-400 text-sm">
                    <thead>
                      <tr className="bg-gray-100">
                        <th className="border border-gray-400 px-3 py-2 text-center w-12">No</th>
                        <th className="border border-gray-400 px-3 py-2 text-left">Mata Pelajaran</th>
                        <th className="border border-gray-400 px-3 py-2 text-center w-20">KKM</th>
                        <th className="border border-gray-400 px-3 py-2 text-center w-20">Nilai</th>
                        <th className="border border-gray-400 px-3 py-2 text-center w-24">Predikat</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.keys(groupedNilai).map(kelompok => (
                        <>
                          <tr key={kelompok} className="bg-gray-50">
                            <td colSpan="5" className="border border-gray-400 px-3 py-2 font-semibold">
                              Kelompok {kelompok}
                            </td>
                          </tr>
                          {groupedNilai[kelompok].map((n, idx) => (
                            <tr key={n.mapel_id}>
                              <td className="border border-gray-400 px-3 py-2 text-center">{idx + 1}</td>
                              <td className="border border-gray-400 px-3 py-2">{n.nama_mapel}</td>
                              <td className="border border-gray-400 px-3 py-2 text-center">{n.kkm || 75}</td>
                              <td className="border border-gray-400 px-3 py-2 text-center font-semibold">
                                {n.nilai_akhir != null ? Number(n.nilai_akhir).toFixed(0) : '-'}
                              </td>
                              <td className="border border-gray-400 px-3 py-2 text-center">
                                {n.nilai_akhir != null
                                  ? Number(n.nilai_akhir) >= 90 ? 'A' 
                                    : Number(n.nilai_akhir) >= 80 ? 'B' 
                                    : Number(n.nilai_akhir) >= 70 ? 'C' 
                                    : 'D'
                                  : '-'}
                              </td>
                            </tr>
                          ))}
                        </>
                      ))}
                      {raportData.nilai?.length === 0 && (
                        <tr>
                          <td colSpan="5" className="border border-gray-400 px-3 py-4 text-center text-gray-500">
                            Belum ada nilai
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Attendance Summary */}
                <div className="mb-6">
                  <h3 className="font-semibold mb-3">B. KETIDAKHADIRAN</h3>
                  <table className="border border-gray-400 text-sm">
                    <tbody>
                      <tr>
                        <td className="border border-gray-400 px-4 py-2">Sakit</td>
                        <td className="border border-gray-400 px-4 py-2">{raportData.absensi?.sakit || 0} hari</td>
                      </tr>
                      <tr>
                        <td className="border border-gray-400 px-4 py-2">Izin</td>
                        <td className="border border-gray-400 px-4 py-2">{raportData.absensi?.izin || 0} hari</td>
                      </tr>
                      <tr>
                        <td className="border border-gray-400 px-4 py-2">Tanpa Keterangan</td>
                        <td className="border border-gray-400 px-4 py-2">{raportData.absensi?.alpa || 0} hari</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Signatures */}
                <div className="mt-12 grid grid-cols-3 gap-8 text-sm text-center">
                  <div>
                    <p>Orang Tua/Wali</p>
                    <div className="mt-16 border-b border-gray-400 mx-8"></div>
                  </div>
                  <div>
                    <p>Wali Kelas</p>
                    <div className="mt-16 border-b border-gray-400 mx-8"></div>
                    <p className="mt-1">{raportData.siswa?.wali_kelas_nama || '_________________'}</p>
                  </div>
                  <div>
                    <p>Kepala Sekolah</p>
                    <div className="mt-16 border-b border-gray-400 mx-8"></div>
                    <p className="mt-1">{raportData.sekolah?.kepala_sekolah || '_________________'}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Print Styles */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .lg\\:col-span-2, .lg\\:col-span-2 * {
            visibility: visible;
          }
          .lg\\:col-span-2 {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }
          .print\\:hidden {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
};

export default Raport;
