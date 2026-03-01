import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const AbsensiMapel = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  
  // Filter states
  const [kelas, setKelas] = useState([]);
  const [mapelList, setMapelList] = useState([]);
  const [guruAssignments, setGuruAssignments] = useState({ mapel_kelas: [], wali_kelas: [] });
  const [tahunAjaran, setTahunAjaran] = useState([]);
  
  const [filter, setFilter] = useState({
    kelas_id: '',
    mapel_id: '',
    tahun_ajaran_id: ''
  });
  
  // Attendance data
  const [siswaList, setSiswaList] = useState([]);
  const [absensiData, setAbsensiData] = useState({}); // { siswa_id: { pertemuan: boolean } }

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    if (filter.kelas_id && filter.mapel_id) {
      fetchAbsensiData();
    }
  }, [filter.kelas_id, filter.mapel_id, filter.tahun_ajaran_id]);

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      const [kelasRes, mapelRes, taRes] = await Promise.all([
        api.get('/kelas'),
        api.get('/mapel'),
        api.get('/tahun-ajaran')
      ]);
      
      setKelas(kelasRes.data);
      setMapelList(mapelRes.data);
      setTahunAjaran(taRes.data);
      
      // Set active tahun ajaran
      const activeTa = taRes.data.find(ta => ta.is_active);
      if (activeTa) {
        setFilter(prev => ({ ...prev, tahun_ajaran_id: activeTa.id }));
      }

      // If user is guru, fetch their assignments
      if (user?.guruId) {
        const assignRes = await api.get(`/guru/${user.guruId}/kelas-mapel`);
        setGuruAssignments(assignRes.data);
      }
    } catch (err) {
      console.error('Error fetching initial data:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchAbsensiData = async () => {
    try {
      setLoading(true);
      const res = await api.get('/absensi-mapel', {
        params: {
          kelas_id: filter.kelas_id,
          mapel_id: filter.mapel_id,
          tahun_ajaran_id: filter.tahun_ajaran_id
        }
      });

      const { data } = res.data;
      setSiswaList(data);

      // Transform to editable format (only Hadir or not)
      const newAbsensiData = {};
      data.forEach(siswa => {
        newAbsensiData[siswa.siswa_id] = {};
        Object.entries(siswa.pertemuan).forEach(([p, info]) => {
          // Convert to boolean: Hadir = true, others = false
          newAbsensiData[siswa.siswa_id][p] = info.status === 'Hadir';
        });
      });
      setAbsensiData(newAbsensiData);
    } catch (err) {
      console.error('Error fetching absensi:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleHadir = (siswaId, pertemuan) => {
    setAbsensiData(prev => ({
      ...prev,
      [siswaId]: {
        ...prev[siswaId],
        [pertemuan]: !prev[siswaId]?.[pertemuan]
      }
    }));
  };

  const handleMarkAllForPertemuan = (pertemuan, isHadir) => {
    setAbsensiData(prev => {
      const newData = { ...prev };
      siswaList.forEach(siswa => {
        if (!newData[siswa.siswa_id]) newData[siswa.siswa_id] = {};
        newData[siswa.siswa_id][pertemuan] = isHadir;
      });
      return newData;
    });
  };

  const handleSaveAll = async () => {
    try {
      setSaving(true);
      
      // Save all pertemuan that have data
      for (let pertemuan = 1; pertemuan <= 16; pertemuan++) {
        const hasDataForPertemuan = siswaList.some(siswa => absensiData[siswa.siswa_id]?.[pertemuan] !== undefined);
        
        if (hasDataForPertemuan) {
          const absensi_list = siswaList.map(siswa => ({
            siswa_id: siswa.siswa_id,
            status: absensiData[siswa.siswa_id]?.[pertemuan] ? 'Hadir' : 'Alpa'
          }));

          await api.post('/absensi-mapel/bulk', {
            kelas_id: parseInt(filter.kelas_id),
            mapel_id: parseInt(filter.mapel_id),
            tahun_ajaran_id: parseInt(filter.tahun_ajaran_id),
            pertemuan: pertemuan,
            absensi_list
          });
        }
      }

      alert('Absensi berhasil disimpan');
    } catch (err) {
      alert(err.response?.data?.error || 'Gagal menyimpan absensi');
    } finally {
      setSaving(false);
    }
  };

  // Filter kelas and mapel based on guru assignments
  const getFilteredKelas = () => {
    if (user?.role !== 'guru' || !user?.guruId) return kelas;
    
    // Get unique kelas_ids from assignments
    const assignedKelasIds = [...new Set(guruAssignments.mapel_kelas.map(a => a.kelas_id).filter(Boolean))];
    return kelas.filter(k => assignedKelasIds.includes(k.id));
  };

  const getFilteredMapel = () => {
    if (user?.role !== 'guru' || !user?.guruId) return mapelList;
    
    // Get mapel assigned to this guru for the selected kelas
    if (filter.kelas_id) {
      const assignedMapelIds = guruAssignments.mapel_kelas
        .filter(a => a.kelas_id === parseInt(filter.kelas_id) || a.kelas_id === null)
        .map(a => a.mapel_id);
      return mapelList.filter(m => assignedMapelIds.includes(m.id));
    }
    
    const assignedMapelIds = [...new Set(guruAssignments.mapel_kelas.map(a => a.mapel_id))];
    return mapelList.filter(m => assignedMapelIds.includes(m.id));
  };

  // Group kelas by tingkat
  const kelasGrouped = getFilteredKelas().reduce((acc, k) => {
    const tingkat = k.tingkat;
    if (!acc[tingkat]) acc[tingkat] = [];
    acc[tingkat].push(k);
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-gray-800">Absensi Mata Pelajaran</h1>
        <p className="text-sm sm:text-base text-gray-500">Kelola kehadiran siswa per pertemuan</p>
      </div>

      {/* Filter */}
      <div className="bg-white rounded-lg shadow-sm p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Kelas</label>
            <select
              value={filter.kelas_id}
              onChange={(e) => {
                setFilter({ ...filter, kelas_id: e.target.value, mapel_id: '' });
                setSiswaList([]);
                setAbsensiData({});
              }}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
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
            <label className="block text-sm font-medium text-gray-700 mb-1">Mata Pelajaran</label>
            <select
              value={filter.mapel_id}
              onChange={(e) => setFilter({ ...filter, mapel_id: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
              disabled={!filter.kelas_id}
            >
              <option value="">Pilih Mata Pelajaran</option>
              {getFilteredMapel().map(m => (
                <option key={m.id} value={m.id}>{m.nama_mapel}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tahun Ajaran</label>
            <select
              value={filter.tahun_ajaran_id}
              onChange={(e) => setFilter({ ...filter, tahun_ajaran_id: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              {tahunAjaran.map(ta => (
                <option key={ta.id} value={ta.id}>{ta.tahun} - {ta.semester}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      {filter.kelas_id && filter.mapel_id ? (
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-4 border-blue-500 border-t-transparent"></div>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-2 py-3 text-center text-xs font-medium text-gray-500 uppercase border-r sticky left-0 bg-gray-50 z-10" style={{minWidth: '40px'}}>No</th>
                      <th className="px-2 py-3 text-left text-xs font-medium text-gray-500 uppercase border-r" style={{minWidth: '80px'}}>NIS</th>
                      <th className="px-2 py-3 text-left text-xs font-medium text-gray-500 uppercase border-r" style={{minWidth: '100px'}}>NISN</th>
                      <th className="px-2 py-3 text-left text-xs font-medium text-gray-500 uppercase border-r" style={{minWidth: '180px'}}>Nama</th>
                      <th className="px-2 py-3 text-center text-xs font-medium text-gray-500 uppercase border-r" style={{minWidth: '30px'}}>JK</th>
                      {[...Array(16)].map((_, i) => (
                        <th 
                          key={i} 
                          className="px-1 py-3 text-center text-xs font-medium text-gray-500 uppercase border-r"
                          style={{minWidth: '36px'}}
                        >
                          {i + 1}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {siswaList.length === 0 ? (
                      <tr>
                        <td colSpan={21} className="px-6 py-12 text-center text-gray-500">
                          Tidak ada siswa di kelas ini
                        </td>
                      </tr>
                    ) : (
                      siswaList.map((siswa, idx) => (
                        <tr key={siswa.siswa_id} className="hover:bg-gray-50">
                          <td className="px-2 py-2 text-center text-gray-500 border-r sticky left-0 bg-white">{idx + 1}</td>
                          <td className="px-2 py-2 text-gray-700 border-r font-mono text-xs">{siswa.nis}</td>
                          <td className="px-2 py-2 text-gray-700 border-r font-mono text-xs">{siswa.nisn || '-'}</td>
                          <td className="px-2 py-2 font-medium text-gray-900 border-r">{siswa.nama}</td>
                          <td className="px-2 py-2 text-center text-gray-500 border-r">{siswa.jenis_kelamin === 'Laki-laki' ? 'L' : 'P'}</td>
                          {[...Array(16)].map((_, i) => {
                            const p = i + 1;
                            const isHadir = absensiData[siswa.siswa_id]?.[p] === true;
                            return (
                              <td 
                                key={p} 
                                className="px-1 py-1 text-center border-r"
                              >
                                <button
                                  onClick={() => handleToggleHadir(siswa.siswa_id, p)}
                                  className={`w-7 h-7 rounded border-2 transition-all flex items-center justify-center ${
                                    isHadir 
                                      ? 'bg-green-500 border-green-600 text-white'
                                      : 'bg-white border-gray-300 text-gray-300 hover:border-gray-400'
                                  }`}
                                  title={isHadir ? 'Hadir' : 'Tidak Hadir'}
                                >
                                  {isHadir && (
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                                    </svg>
                                  )}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              
              {/* Save Button */}
              {siswaList.length > 0 && (
                <div className="p-4 border-t border-gray-200 flex justify-end">
                  <button
                    onClick={() => handleSaveAll()}
                    disabled={saving}
                    className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 flex items-center gap-2"
                  >
                    {saving ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                        Menyimpan...
                      </>
                    ) : (
                      <>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                        </svg>
                        Simpan Absensi
                      </>
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm p-12 text-center text-gray-500">
          Pilih kelas dan mata pelajaran untuk melihat daftar siswa
        </div>
      )}

      {/* Legend */}
      <div className="bg-white rounded-lg shadow-sm p-4">
        <h3 className="text-sm font-medium text-gray-700 mb-2">Keterangan:</h3>
        <div className="flex flex-wrap gap-4 text-sm">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 flex items-center justify-center rounded border-2 bg-green-500 border-green-600 text-white">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
              </svg>
            </span>
            <span className="text-gray-600">= Hadir</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 flex items-center justify-center rounded border-2 bg-white border-gray-300">
            </span>
            <span className="text-gray-600">= Tidak Hadir</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AbsensiMapel;
