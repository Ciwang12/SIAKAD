import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const InputAbsensi = () => {
  const { user } = useAuth();
  const [kelas, setKelas] = useState([]);
  const [siswa, setSiswa] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [waliKelasInfo, setWaliKelasInfo] = useState([]); // Classes where user is wali kelas

  const [filter, setFilter] = useState({
    kelas_id: '',
    tanggal: new Date().toISOString().split('T')[0]
  });

  const [absensiData, setAbsensiData] = useState([]);

  useEffect(() => {
    fetchKelas();
  }, []);

  useEffect(() => {
    if (filter.kelas_id && filter.tanggal) {
      fetchSiswaAndAbsensi();
    }
  }, [filter.kelas_id, filter.tanggal]);

  const fetchKelas = async () => {
    try {
      const res = await api.get('/kelas');
      let kelasData = res.data;
      
      // If user is guru, fetch their wali kelas assignments
      if (user?.guruId) {
        const guruRes = await api.get(`/guru/${user.guruId}/kelas-mapel`);
        setWaliKelasInfo(guruRes.data.wali_kelas || []);
        
        // Filter kelas to only show classes where user is wali kelas
        if (user?.role === 'guru') {
          const waliKelasIds = guruRes.data.wali_kelas.map(k => k.kelas_id);
          kelasData = kelasData.filter(k => waliKelasIds.includes(k.id));
        }
      }
      
      setKelas(kelasData);
    } catch (err) {
      console.error('Error fetching kelas:', err);
    }
  };

  const fetchSiswaAndAbsensi = async () => {
    try {
      setLoading(true);
      const [siswaRes, absensiRes] = await Promise.all([
        api.get(`/siswa?kelas_id=${filter.kelas_id}&limit=100`),
        api.get(`/absensi?kelas_id=${filter.kelas_id}&tanggal_start=${filter.tanggal}&tanggal_end=${filter.tanggal}`)
      ]);
      
      const siswaList = siswaRes.data.data || [];
      const absensiList = absensiRes.data || [];

      // Map existing absensi to siswa
      const mapped = siswaList.map(s => {
        const existing = absensiList.find(a => a.siswa_id === s.id);
        return {
          siswa_id: s.id,
          nama: s.nama,
          nis: s.nis,
          status: existing?.status || 'Hadir',
          keterangan: existing?.keterangan || '',
          absensi_id: existing?.id || null
        };
      });

      setSiswa(siswaList);
      setAbsensiData(mapped);
    } catch (err) {
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = (siswaId, status) => {
    setAbsensiData(prev => prev.map(a => 
      a.siswa_id === siswaId ? { ...a, status } : a
    ));
  };

  const handleKeteranganChange = (siswaId, keterangan) => {
    setAbsensiData(prev => prev.map(a => 
      a.siswa_id === siswaId ? { ...a, keterangan } : a
    ));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const payload = absensiData.map(a => ({
        siswa_id: a.siswa_id,
        tanggal: filter.tanggal,
        status: a.status,
        keterangan: a.keterangan
      }));

      await api.post('/absensi/bulk', { 
        tanggal: filter.tanggal,
        kelas_id: parseInt(filter.kelas_id),
        absensi_list: payload 
      });
      alert('Absensi harian berhasil disimpan');
      fetchSiswaAndAbsensi();
    } catch (err) {
      alert(err.response?.data?.error || 'Gagal menyimpan absensi');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkAll = (status) => {
    setAbsensiData(prev => prev.map(a => ({ ...a, status })));
  };

  const statusOptions = ['Hadir', 'Izin', 'Sakit', 'Alpa'];
  const statusColors = {
    Hadir: 'bg-green-100 text-green-800 border-green-200',
    Izin: 'bg-blue-100 text-blue-800 border-blue-200',
    Sakit: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    Alpa: 'bg-red-100 text-red-800 border-red-200'
  };

  // Calculate summary
  const summary = absensiData.reduce((acc, a) => {
    acc[a.status] = (acc[a.status] || 0) + 1;
    return acc;
  }, {});

  // Check if user has access
  const isAdmin = ['sekretaris', 'kepala_sekolah'].includes(user?.role);
  const hasWaliKelas = waliKelasInfo.length > 0;
  const hasAccess = isAdmin || hasWaliKelas;

  // Group kelas by tingkat
  const kelasGrouped = kelas.reduce((acc, k) => {
    const tingkat = k.tingkat;
    if (!acc[tingkat]) acc[tingkat] = [];
    acc[tingkat].push(k);
    return acc;
  }, {});

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-gray-800">Absensi Harian</h1>
        <p className="text-sm sm:text-base text-gray-500">Kelola kehadiran siswa harian (untuk Raport)</p>
        {user?.role === 'guru' && hasWaliKelas && (
          <p className="text-xs text-blue-600 mt-1">
            Anda adalah wali kelas dari: {waliKelasInfo.map(k => k.nama_kelas).join(', ')}
          </p>
        )}
      </div>

      {!hasAccess ? (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
          <svg className="w-12 h-12 text-yellow-500 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <h3 className="text-lg font-semibold text-yellow-800 mb-2">Akses Terbatas</h3>
          <p className="text-yellow-700">
            Hanya Wali Kelas atau Sekretaris/Kepala Sekolah yang dapat mengisi absensi harian.
          </p>
          <p className="text-sm text-yellow-600 mt-2">
            Jika Anda adalah guru mata pelajaran, gunakan menu "Absen Mapel" untuk absensi per pertemuan.
          </p>
        </div>
      ) : (
        <>
          {/* Filter */}
          <div className="bg-white rounded-lg shadow-sm p-4 sm:p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Kelas</label>
                <select
                  value={filter.kelas_id}
                  onChange={(e) => {
                    setFilter({ ...filter, kelas_id: e.target.value });
                    setAbsensiData([]);
                  }}
                  className="w-full px-3 sm:px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Pilih Kelas</option>
                  {Object.entries(kelasGrouped).sort(([a], [b]) => a - b).map(([tingkat, kelasList]) => (
                    <optgroup key={tingkat} label={`Kelas ${tingkat}`}>
                      {kelasList.map(k => (
                        <option key={k.id} value={k.id}>{k.nama_kelas}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tanggal</label>
                <input
                  type="date"
                  value={filter.tanggal}
                  onChange={(e) => setFilter({ ...filter, tanggal: e.target.value })}
                  className="w-full px-3 sm:px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Summary & Quick Actions */}
          {absensiData.length > 0 && (
            <div className="bg-white rounded-lg shadow-sm p-4 sm:p-6">
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-4 sm:flex sm:flex-wrap gap-2 sm:gap-3">
                  {statusOptions.map(status => (
                    <div key={status} className={`px-2 sm:px-4 py-1 sm:py-2 rounded-lg border text-center sm:text-left ${statusColors[status]}`}>
                      <span className="font-semibold text-sm sm:text-base">{summary[status] || 0}</span>
                      <span className="ml-1 text-xs sm:text-sm hidden sm:inline">{status}</span>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs sm:text-sm text-gray-500 mr-1 sm:mr-2">Tandai Semua:</span>
                  {statusOptions.map(status => (
                    <button
                      key={status}
                      onClick={() => handleMarkAll(status)}
                      className={`px-2 sm:px-3 py-1 text-xs sm:text-sm rounded-lg border ${statusColors[status]} hover:opacity-80`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Table */}
          {filter.kelas_id && filter.tanggal ? (
            <div className="bg-white rounded-lg shadow-sm overflow-hidden">
              {loading ? (
                <div className="flex items-center justify-center h-64">
                  <div className="animate-spin rounded-full h-8 w-8 border-4 border-blue-500 border-t-transparent"></div>
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-2 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">No</th>
                          <th className="hidden sm:table-cell px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">NIS</th>
                          <th className="px-2 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Nama</th>
                          <th className="px-2 sm:px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">Status</th>
                          <th className="hidden md:table-cell px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Keterangan</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {absensiData.length === 0 ? (
                          <tr>
                            <td colSpan="5" className="px-6 py-12 text-center text-gray-500">
                              Tidak ada siswa di kelas ini
                            </td>
                          </tr>
                        ) : (
                          absensiData.map((a, idx) => (
                            <tr key={a.siswa_id} className="hover:bg-gray-50">
                              <td className="px-2 sm:px-6 py-2 sm:py-4 text-gray-500 text-sm">{idx + 1}</td>
                              <td className="hidden sm:table-cell px-6 py-4 text-gray-500">{a.nis}</td>
                              <td className="px-2 sm:px-6 py-2 sm:py-4 font-medium text-gray-900 text-sm sm:text-base">{a.nama}</td>
                              <td className="px-2 sm:px-6 py-2 sm:py-4">
                                <div className="flex justify-center gap-0.5 sm:gap-1">
                                  {statusOptions.map(status => (
                                    <button
                                      key={status}
                                      onClick={() => handleStatusChange(a.siswa_id, status)}
                                      className={`px-1.5 sm:px-3 py-1 text-[10px] sm:text-xs font-medium rounded-lg border transition-all ${
                                        a.status === status 
                                          ? statusColors[status] + ' ring-2 ring-offset-1 ring-gray-400'
                                          : 'bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100'
                                      }`}
                                    >
                                      {status.charAt(0)}
                                    </button>
                                  ))}
                                </div>
                              </td>
                              <td className="hidden md:table-cell px-6 py-4">
                                <input
                                  type="text"
                                  value={a.keterangan}
                                  onChange={(e) => handleKeteranganChange(a.siswa_id, e.target.value)}
                                  className="w-full px-3 py-1 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                                  placeholder="Keterangan..."
                                />
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                  {absensiData.length > 0 && (
                    <div className="p-3 sm:p-4 border-t border-gray-200 flex justify-end">
                      <button
                        onClick={handleSave}
                        disabled={saving}
                        className="px-4 sm:px-6 py-2 bg-blue-500 text-white text-sm sm:text-base rounded-lg hover:bg-blue-600 disabled:opacity-50 flex items-center gap-2"
                      >
                        {saving ? (
                          <>
                            <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                            Menyimpan...
                          </>
                        ) : (
                          'Simpan Absensi'
                        )}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-lg shadow-sm p-6 sm:p-12 text-center text-gray-500 text-sm sm:text-base">
              Pilih kelas dan tanggal untuk melihat daftar siswa
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default InputAbsensi;
