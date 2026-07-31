import { useState, useEffect } from 'react';
import api from '../services/api';

const Raport = () => {
  const [kelas, setKelas] = useState([]);
  const [tahunAjaran, setTahunAjaran] = useState([]);
  const [siswa, setSiswa] = useState([]);
  const [selectedSiswa, setSelectedSiswa] = useState(null);
  const [loading, setLoading] = useState(false);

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

  const handleSelectSiswa = (s) => {
    setSelectedSiswa(s);
  };

  const handleDownloadDocx = async () => {
    if (!selectedSiswa || !filter.tahun_ajaran_id) {
      alert('Pilih siswa dan tahun ajaran terlebih dahulu');
      return;
    }

    try {
      setLoading(true);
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
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-gray-800">Raport Siswa</h1>
        <p className="text-sm sm:text-base text-gray-500">Export raport siswa ke format DOCX</p>
      </div>

      {/* Filter */}
      <div className="bg-white rounded-lg shadow-sm p-4 sm:p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Kelas</label>
            <select
              value={filter.kelas_id}
              onChange={(e) => {
                setFilter({ ...filter, kelas_id: e.target.value });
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
        {/* Siswa List */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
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
                    onClick={() => handleSelectSiswa(s)}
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

        {/* Download Panel */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-lg shadow-sm overflow-hidden">
            <div className="p-6">
              {!selectedSiswa ? (
                <div className="text-center py-12">
                  <svg className="w-16 h-16 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <p className="text-gray-500">Pilih siswa untuk mengunduh raport</p>
                </div>
              ) : (
                <div className="text-center py-8">
                  <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg className="w-10 h-10 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </div>
                  <h3 className="text-xl font-semibold text-gray-800 mb-1">{selectedSiswa.nama}</h3>
                  <p className="text-gray-500 mb-6">NIS: {selectedSiswa.nis}</p>
                  
                  <button
                    onClick={handleDownloadDocx}
                    disabled={loading || !filter.tahun_ajaran_id}
                    className="inline-flex items-center gap-2 px-6 py-3 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
                  >
                    {loading ? (
                      <>
                        <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                        Mengunduh...
                      </>
                    ) : (
                      <>
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                        Download Raport (DOCX)
                      </>
                    )}
                  </button>
                  
                  {!filter.tahun_ajaran_id && (
                    <p className="text-sm text-red-500 mt-3">Pilih tahun ajaran terlebih dahulu</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Raport;
