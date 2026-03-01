import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const InputNilai = () => {
  const { user, hasRole } = useAuth();
  const [kelas, setKelas] = useState([]);
  const [mapel, setMapel] = useState([]);
  const [tahunAjaran, setTahunAjaran] = useState([]);
  const [siswa, setSiswa] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [filter, setFilter] = useState({
    kelas_id: '',
    mapel_id: '',
    tahun_ajaran_id: ''
  });

  // nilaiData structure: { siswa_id: { jenis_nilai: nilai, ... }, ... }
  const [nilaiData, setNilaiData] = useState({});

  const jenisNilaiOptions = [
    'Ulangan Harian',
    'Tugas',
    'UTS',
    'UAS',
    'Ujian Praktik'
  ];

  // Untuk nilai raport (pengetahuan & keterampilan)
  const [nilaiRaport, setNilaiRaport] = useState({});
  const [nilaiRaportManual, setNilaiRaportManual] = useState({}); // Track manual edits
  const [viewMode, setViewMode] = useState('komponen'); // 'komponen' atau 'raport'

  // Function to calculate nilai raport from komponen
  const calculateNilaiRaport = (siswaId, nilaiObj) => {
    // Pengetahuan = rata-rata (UH, Tugas, UTS, UAS)
    const pengetahuanComponents = ['Ulangan Harian', 'Tugas', 'UTS', 'UAS'];
    const pengetahuanValues = pengetahuanComponents
      .map(jenis => nilaiObj[jenis])
      .filter(v => v !== '' && v !== null && v !== undefined)
      .map(v => parseFloat(v));
    
    const nilaiPengetahuan = pengetahuanValues.length > 0 
      ? (pengetahuanValues.reduce((a, b) => a + b, 0) / pengetahuanValues.length).toFixed(2)
      : '';
    
    // Keterampilan = Praktik
    const nilaiKeterampilan = nilaiObj['Ujian Praktik'] !== '' && nilaiObj['Ujian Praktik'] !== null && nilaiObj['Ujian Praktik'] !== undefined
      ? parseFloat(nilaiObj['Ujian Praktik']).toFixed(2)
      : '';
    
    return { nilai_pengetahuan: nilaiPengetahuan, nilai_keterampilan: nilaiKeterampilan };
  };

  useEffect(() => {
    fetchKelas();
    fetchTahunAjaran();
  }, []);

  useEffect(() => {
    if (filter.kelas_id) {
      fetchMapel();
    }
  }, [filter.kelas_id]);

  useEffect(() => {
    if (filter.kelas_id && filter.mapel_id && filter.tahun_ajaran_id) {
      fetchSiswaAndNilai();
    }
  }, [filter.kelas_id, filter.mapel_id, filter.tahun_ajaran_id]);

  const fetchKelas = async () => {
    try {
      if (hasRole('guru') && user?.guruId) {
        const res = await api.get(`/guru-mapel/guru/${user.guruId}`);
        const uniqueKelas = [...new Map(res.data.filter(gm => gm.kelas_id).map(gm => [gm.kelas_id, { id: gm.kelas_id, nama_kelas: gm.nama_kelas }])).values()];
        setKelas(uniqueKelas);
      } else {
        const res = await api.get('/kelas');
        setKelas(res.data);
      }
    } catch (err) {
      console.error('Error fetching kelas:', err);
    }
  };

  const fetchMapel = async () => {
    try {
      if (hasRole('guru') && user?.guruId) {
        const res = await api.get(`/guru-mapel/guru/${user.guruId}`);
        const filteredMapel = res.data.filter(
          gm => gm.kelas_id && gm.kelas_id.toString() === filter.kelas_id
        );
        const uniqueMapel = [...new Map(filteredMapel.map(m => [m.mapel_id, m])).values()];
        setMapel(uniqueMapel.map(m => ({ id: m.mapel_id, nama_mapel: m.nama_mapel })));
      } else {
        const res = await api.get('/mapel');
        setMapel(res.data);
      }
    } catch (err) {
      console.error('Error fetching mapel:', err);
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

  const fetchSiswaAndNilai = async () => {
    try {
      setLoading(true);
      
      // Fetch siswa
      const siswaRes = await api.get(`/siswa?kelas_id=${filter.kelas_id}&limit=100`);
      const siswaList = siswaRes.data.data || [];
      setSiswa(siswaList);

      // Fetch all nilai for all jenis_nilai
      const nilaiPromises = jenisNilaiOptions.map(jenis =>
        api.get(`/nilai?kelas_id=${filter.kelas_id}&mapel_id=${filter.mapel_id}&tahun_ajaran_id=${filter.tahun_ajaran_id}&jenis_nilai=${encodeURIComponent(jenis)}`)
      );
      const nilaiResponses = await Promise.all(nilaiPromises);

      // Build nilaiData structure
      const newNilaiData = {};
      const newNilaiRaport = {};
      const newNilaiRaportManual = {};
      siswaList.forEach(s => {
        newNilaiData[s.id] = {};
        jenisNilaiOptions.forEach(jenis => {
          newNilaiData[s.id][jenis] = '';
        });
        newNilaiRaport[s.id] = {
          nilai_pengetahuan: '',
          nilai_keterampilan: '',
          deskripsi_pengetahuan: '',
          deskripsi_keterampilan: ''
        };
        newNilaiRaportManual[s.id] = { pengetahuan: false, keterampilan: false };
      });

      // Fill in existing komponen nilai
      nilaiResponses.forEach((res, idx) => {
        const jenis = jenisNilaiOptions[idx];
        (res.data || []).forEach(n => {
          if (newNilaiData[n.siswa_id]) {
            newNilaiData[n.siswa_id][jenis] = n.nilai ?? '';
          }
        });
      });

      // Fetch existing nilai raport
      try {
        const raportRes = await api.get(`/nilai?kelas_id=${filter.kelas_id}&mapel_id=${filter.mapel_id}&tahun_ajaran_id=${filter.tahun_ajaran_id}&jenis_nilai=${encodeURIComponent('Nilai Raport')}`);
        (raportRes.data || []).forEach(n => {
          if (newNilaiRaport[n.siswa_id]) {
            if (n.nilai_pengetahuan != null) {
              newNilaiRaport[n.siswa_id].nilai_pengetahuan = n.nilai_pengetahuan;
              newNilaiRaportManual[n.siswa_id].pengetahuan = true; // Mark as saved from DB
            }
            if (n.nilai_keterampilan != null) {
              newNilaiRaport[n.siswa_id].nilai_keterampilan = n.nilai_keterampilan;
              newNilaiRaportManual[n.siswa_id].keterampilan = true; // Mark as saved from DB
            }
            if (n.deskripsi_pengetahuan) newNilaiRaport[n.siswa_id].deskripsi_pengetahuan = n.deskripsi_pengetahuan;
            if (n.deskripsi_keterampilan) newNilaiRaport[n.siswa_id].deskripsi_keterampilan = n.deskripsi_keterampilan;
          }
        });
      } catch (err) {
        console.error('Error fetching nilai raport:', err);
      }

      // Auto-calculate nilai raport for students without saved raport values
      siswaList.forEach(s => {
        const calculated = calculateNilaiRaport(s.id, newNilaiData[s.id]);
        // Only use calculated if no manual/saved value exists
        if (!newNilaiRaportManual[s.id].pengetahuan && calculated.nilai_pengetahuan !== '') {
          newNilaiRaport[s.id].nilai_pengetahuan = calculated.nilai_pengetahuan;
        }
        if (!newNilaiRaportManual[s.id].keterampilan && calculated.nilai_keterampilan !== '') {
          newNilaiRaport[s.id].nilai_keterampilan = calculated.nilai_keterampilan;
        }
      });

      setNilaiData(newNilaiData);
      setNilaiRaport(newNilaiRaport);
      setNilaiRaportManual(newNilaiRaportManual);
    } catch (err) {
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleNilaiChange = (siswaId, jenisNilai, nilai) => {
    const newNilaiObj = {
      ...nilaiData[siswaId],
      [jenisNilai]: nilai
    };
    
    setNilaiData(prev => ({
      ...prev,
      [siswaId]: newNilaiObj
    }));

    // Auto-calculate nilai raport
    const calculated = calculateNilaiRaport(siswaId, newNilaiObj);
    
    setNilaiRaport(prev => ({
      ...prev,
      [siswaId]: {
        ...prev[siswaId],
        // Only update if not manually edited or if it's a fresh calculation
        nilai_pengetahuan: !nilaiRaportManual[siswaId]?.pengetahuan ? calculated.nilai_pengetahuan : prev[siswaId]?.nilai_pengetahuan,
        nilai_keterampilan: !nilaiRaportManual[siswaId]?.keterampilan ? calculated.nilai_keterampilan : prev[siswaId]?.nilai_keterampilan
      }
    }));
  };

  const handleNilaiRaportChange = (siswaId, field, value) => {
    setNilaiRaport(prev => ({
      ...prev,
      [siswaId]: {
        ...prev[siswaId],
        [field]: value
      }
    }));

    // Mark as manually edited so auto-calculation doesn't override
    if (field === 'nilai_pengetahuan') {
      setNilaiRaportManual(prev => ({
        ...prev,
        [siswaId]: { ...prev[siswaId], pengetahuan: true }
      }));
    } else if (field === 'nilai_keterampilan') {
      setNilaiRaportManual(prev => ({
        ...prev,
        [siswaId]: { ...prev[siswaId], keterampilan: true }
      }));
    }
  };

  // Function to reset to auto-calculated value
  const resetToCalculated = (siswaId, type) => {
    const calculated = calculateNilaiRaport(siswaId, nilaiData[siswaId]);
    if (type === 'pengetahuan') {
      setNilaiRaport(prev => ({
        ...prev,
        [siswaId]: { ...prev[siswaId], nilai_pengetahuan: calculated.nilai_pengetahuan }
      }));
      setNilaiRaportManual(prev => ({
        ...prev,
        [siswaId]: { ...prev[siswaId], pengetahuan: false }
      }));
    } else if (type === 'keterampilan') {
      setNilaiRaport(prev => ({
        ...prev,
        [siswaId]: { ...prev[siswaId], nilai_keterampilan: calculated.nilai_keterampilan }
      }));
      setNilaiRaportManual(prev => ({
        ...prev,
        [siswaId]: { ...prev[siswaId], keterampilan: false }
      }));
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      
      if (viewMode === 'komponen') {
        // Build payload for komponen nilai
        const payload = [];
        Object.entries(nilaiData).forEach(([siswaId, nilaiObj]) => {
          Object.entries(nilaiObj).forEach(([jenisNilai, nilai]) => {
            // Only save non-empty values
            if (nilai !== '' && nilai !== null && nilai !== undefined) {
              payload.push({
                siswa_id: parseInt(siswaId),
                mapel_id: parseInt(filter.mapel_id),
                tahun_ajaran_id: parseInt(filter.tahun_ajaran_id),
                jenis_nilai: jenisNilai,
                nilai: parseFloat(nilai)
              });
            }
          });
        });

        await api.post('/nilai/bulk', { nilai: payload });
      } else {
        // Build payload for nilai raport (pengetahuan & keterampilan)
        const payload = [];
        Object.entries(nilaiRaport).forEach(([siswaId, data]) => {
          if (data.nilai_pengetahuan !== '' || data.nilai_keterampilan !== '') {
            payload.push({
              siswa_id: parseInt(siswaId),
              mapel_id: parseInt(filter.mapel_id),
              tahun_ajaran_id: parseInt(filter.tahun_ajaran_id),
              jenis_nilai: 'Nilai Raport',
              nilai_pengetahuan: data.nilai_pengetahuan !== '' ? parseFloat(data.nilai_pengetahuan) : null,
              nilai_keterampilan: data.nilai_keterampilan !== '' ? parseFloat(data.nilai_keterampilan) : null,
              deskripsi_pengetahuan: data.deskripsi_pengetahuan || null,
              deskripsi_keterampilan: data.deskripsi_keterampilan || null
            });
          }
        });

        await api.post('/nilai/bulk-raport', { nilai: payload });
      }
      
      alert('Nilai berhasil disimpan');
      fetchSiswaAndNilai();
    } catch (err) {
      alert(err.response?.data?.error || 'Gagal menyimpan nilai');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-gray-800">Input Nilai</h1>
        <p className="text-sm sm:text-base text-gray-500">Kelola nilai siswa per mata pelajaran</p>
      </div>

      {/* Filter */}
      <div className="bg-white rounded-lg shadow-sm p-4 sm:p-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Kelas</label>
            <select
              value={filter.kelas_id}
              onChange={(e) => {
                setFilter({ ...filter, kelas_id: e.target.value, mapel_id: '' });
                setNilaiData({});
                setNilaiRaport({});
                setSiswa([]);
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
            <label className="block text-sm font-medium text-gray-700 mb-1">Mata Pelajaran</label>
            <select
              value={filter.mapel_id}
              onChange={(e) => setFilter({ ...filter, mapel_id: e.target.value })}
              className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
              disabled={!filter.kelas_id}
            >
              <option value="">Pilih Mapel</option>
              {mapel.map(m => (
                <option key={m.id} value={m.id}>{m.nama_mapel}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tahun Ajaran</label>
            <select
              value={filter.tahun_ajaran_id}
              onChange={(e) => setFilter({ ...filter, tahun_ajaran_id: e.target.value })}
              className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Pilih Tahun Ajaran</option>
              {tahunAjaran.map(t => (
                <option key={t.id} value={t.id}>
                  {t.tahun} - {t.semester} {t.is_active && '(Aktif)'}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* View Mode Tabs */}
      {filter.kelas_id && filter.mapel_id && filter.tahun_ajaran_id && (
        <div className="flex gap-2">
          <button
            onClick={() => setViewMode('komponen')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              viewMode === 'komponen' 
                ? 'bg-blue-500 text-white' 
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            Komponen Nilai
          </button>
          <button
            onClick={() => setViewMode('raport')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              viewMode === 'raport' 
                ? 'bg-blue-500 text-white' 
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            Nilai Raport
          </button>
        </div>
      )}

      {/* Table */}
      {filter.kelas_id && filter.mapel_id && filter.tahun_ajaran_id ? (
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-4 border-blue-500 border-t-transparent"></div>
            </div>
          ) : viewMode === 'komponen' ? (
            /* Komponen Nilai Table */
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th rowSpan="2" className="px-2 py-3 text-center text-xs font-medium text-gray-500 uppercase border-b border-r">No</th>
                      <th rowSpan="2" className="px-2 py-3 text-center text-xs font-medium text-gray-500 uppercase border-b border-r">NIS</th>
                      <th rowSpan="2" className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase border-b border-r min-w-[150px]">Nama</th>
                      <th rowSpan="2" className="px-2 py-3 text-center text-xs font-medium text-gray-500 uppercase border-b border-r">JK</th>
                      <th colSpan="5" className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase border-b">Nilai</th>
                    </tr>
                    <tr className="bg-gray-100">
                      {jenisNilaiOptions.map(jenis => (
                        <th key={jenis} className="px-1 py-2 text-center text-xs font-medium text-gray-600 border-r last:border-r-0 whitespace-nowrap">
                          {jenis === 'Ulangan Harian' ? 'UH' : 
                           jenis === 'Ujian Praktik' ? 'Praktik' : jenis}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {siswa.length === 0 ? (
                      <tr>
                        <td colSpan="9" className="px-6 py-12 text-center text-gray-500">
                          Tidak ada siswa di kelas ini
                        </td>
                      </tr>
                    ) : (
                      siswa.map((s, idx) => (
                        <tr key={s.id} className="hover:bg-gray-50">
                          <td className="px-2 py-2 text-center text-gray-500 text-sm border-r">{idx + 1}</td>
                          <td className="px-2 py-2 text-center text-gray-500 text-sm border-r">{s.nis}</td>
                          <td className="px-3 py-2 font-medium text-gray-900 text-sm border-r">{s.nama}</td>
                          <td className="px-2 py-2 text-center text-gray-500 text-sm border-r">{s.jenis_kelamin === 'Laki-laki' ? 'L' : 'P'}</td>
                          {jenisNilaiOptions.map(jenis => (
                            <td key={jenis} className="px-1 py-2 text-center border-r last:border-r-0">
                              <input
                                type="number"
                                value={nilaiData[s.id]?.[jenis] ?? ''}
                                onChange={(e) => handleNilaiChange(s.id, jenis, e.target.value)}
                                className="w-14 px-1 py-1 text-center border border-gray-200 rounded focus:ring-2 focus:ring-blue-500 text-sm"
                                min="0"
                                max="100"
                                step="0.01"
                              />
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              {siswa.length > 0 && (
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
                      'Simpan Nilai'
                    )}
                  </button>
                </div>
              )}
            </>
          ) : (
            /* Nilai Raport Table */
            <>
              {/* Info Box */}
              <div className="p-3 bg-blue-50 border-b border-blue-100 text-sm text-blue-700">
                <div className="flex items-center gap-2">
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                  </svg>
                  <span><strong>Pengetahuan</strong> = rata-rata (UH, Tugas, UTS, UAS) | <strong>Keterampilan</strong> = Praktik</span>
                </div>
                <div className="mt-1 text-xs text-blue-600">
                  Nilai otomatis dihitung dari Komponen Nilai. Anda dapat mengedit manual jika diperlukan.
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th rowSpan="2" className="px-2 py-3 text-center text-xs font-medium text-gray-500 uppercase border-b border-r">No</th>
                      <th rowSpan="2" className="px-2 py-3 text-center text-xs font-medium text-gray-500 uppercase border-b border-r">NIS</th>
                      <th rowSpan="2" className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase border-b border-r min-w-[150px]">Nama</th>
                      <th colSpan="2" className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase border-b border-r bg-blue-50">Pengetahuan</th>
                      <th colSpan="2" className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase border-b bg-green-50">Keterampilan</th>
                    </tr>
                    <tr className="bg-gray-100">
                      <th className="px-2 py-2 text-center text-xs font-medium text-gray-600 border-r bg-blue-50">Nilai</th>
                      <th className="px-2 py-2 text-center text-xs font-medium text-gray-600 border-r bg-blue-50 min-w-[200px]">Deskripsi</th>
                      <th className="px-2 py-2 text-center text-xs font-medium text-gray-600 border-r bg-green-50">Nilai</th>
                      <th className="px-2 py-2 text-center text-xs font-medium text-gray-600 bg-green-50 min-w-[200px]">Deskripsi</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {siswa.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="px-6 py-12 text-center text-gray-500">
                          Tidak ada siswa di kelas ini
                        </td>
                      </tr>
                    ) : (
                      siswa.map((s, idx) => {
                        const calculated = calculateNilaiRaport(s.id, nilaiData[s.id] || {});
                        const isManualPengetahuan = nilaiRaportManual[s.id]?.pengetahuan;
                        const isManualKeterampilan = nilaiRaportManual[s.id]?.keterampilan;
                        
                        return (
                          <tr key={s.id} className="hover:bg-gray-50">
                            <td className="px-2 py-2 text-center text-gray-500 text-sm border-r">{idx + 1}</td>
                            <td className="px-2 py-2 text-center text-gray-500 text-sm border-r">{s.nis}</td>
                            <td className="px-3 py-2 font-medium text-gray-900 text-sm border-r">{s.nama}</td>
                            <td className="px-1 py-2 text-center border-r bg-blue-50/30">
                              <div className="flex flex-col items-center gap-1">
                                <div className="relative">
                                  <input
                                    type="number"
                                    value={nilaiRaport[s.id]?.nilai_pengetahuan ?? ''}
                                    onChange={(e) => handleNilaiRaportChange(s.id, 'nilai_pengetahuan', e.target.value)}
                                    className={`w-16 px-1 py-1 text-center border rounded focus:ring-2 focus:ring-blue-500 text-sm ${
                                      isManualPengetahuan ? 'border-orange-300 bg-orange-50' : 'border-gray-200'
                                    }`}
                                    min="0"
                                    max="100"
                                    step="0.01"
                                  />
                                </div>
                                {isManualPengetahuan && calculated.nilai_pengetahuan !== '' && (
                                  <button
                                    onClick={() => resetToCalculated(s.id, 'pengetahuan')}
                                    className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1"
                                    title={`Reset ke nilai hitung: ${calculated.nilai_pengetahuan}`}
                                  >
                                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                    </svg>
                                    {calculated.nilai_pengetahuan}
                                  </button>
                                )}
                                {!isManualPengetahuan && calculated.nilai_pengetahuan !== '' && (
                                  <span className="text-xs text-gray-400">otomatis</span>
                                )}
                              </div>
                            </td>
                            <td className="px-1 py-2 border-r bg-blue-50/30">
                              <textarea
                                value={nilaiRaport[s.id]?.deskripsi_pengetahuan ?? ''}
                                onChange={(e) => handleNilaiRaportChange(s.id, 'deskripsi_pengetahuan', e.target.value)}
                                className="w-full px-2 py-1 border border-gray-200 rounded focus:ring-2 focus:ring-blue-500 text-sm resize-none"
                                rows="2"
                                placeholder="Deskripsi capaian pengetahuan..."
                              />
                            </td>
                            <td className="px-1 py-2 text-center border-r bg-green-50/30">
                              <div className="flex flex-col items-center gap-1">
                                <div className="relative">
                                  <input
                                    type="number"
                                    value={nilaiRaport[s.id]?.nilai_keterampilan ?? ''}
                                    onChange={(e) => handleNilaiRaportChange(s.id, 'nilai_keterampilan', e.target.value)}
                                    className={`w-16 px-1 py-1 text-center border rounded focus:ring-2 focus:ring-blue-500 text-sm ${
                                      isManualKeterampilan ? 'border-orange-300 bg-orange-50' : 'border-gray-200'
                                    }`}
                                    min="0"
                                    max="100"
                                    step="0.01"
                                  />
                                </div>
                                {isManualKeterampilan && calculated.nilai_keterampilan !== '' && (
                                  <button
                                    onClick={() => resetToCalculated(s.id, 'keterampilan')}
                                    className="text-xs text-green-600 hover:text-green-800 flex items-center gap-1"
                                    title={`Reset ke nilai praktik: ${calculated.nilai_keterampilan}`}
                                  >
                                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                    </svg>
                                    {calculated.nilai_keterampilan}
                                  </button>
                                )}
                                {!isManualKeterampilan && calculated.nilai_keterampilan !== '' && (
                                  <span className="text-xs text-gray-400">otomatis</span>
                                )}
                              </div>
                            </td>
                            <td className="px-1 py-2 bg-green-50/30">
                              <textarea
                                value={nilaiRaport[s.id]?.deskripsi_keterampilan ?? ''}
                                onChange={(e) => handleNilaiRaportChange(s.id, 'deskripsi_keterampilan', e.target.value)}
                                className="w-full px-2 py-1 border border-gray-200 rounded focus:ring-2 focus:ring-blue-500 text-sm resize-none"
                                rows="2"
                                placeholder="Deskripsi capaian keterampilan..."
                              />
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              {siswa.length > 0 && (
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
                      'Simpan Nilai Raport'
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm p-6 sm:p-12 text-center text-gray-500 text-sm sm:text-base">
          Pilih kelas, mata pelajaran, dan tahun ajaran untuk melihat daftar siswa
        </div>
      )}
    </div>
  );
};

export default InputNilai;
