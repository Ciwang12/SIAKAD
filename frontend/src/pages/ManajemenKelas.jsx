import { useState, useEffect } from 'react';
import api from '../services/api';

const ManajemenKelas = () => {
  const [kelas, setKelas] = useState([]);
  const [guru, setGuru] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [selectedKelas, setSelectedKelas] = useState(null);

  const [formData, setFormData] = useState({
    nama_kelas: '',
    tingkat: '10',
    wali_kelas_id: ''
  });

  useEffect(() => {
    fetchKelas();
    fetchGuru();
  }, []);

  const fetchKelas = async () => {
    try {
      setLoading(true);
      const res = await api.get('/kelas');
      setKelas(res.data);
    } catch (err) {
      console.error('Error fetching kelas:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchGuru = async () => {
    try {
      const res = await api.get('/guru');
      setGuru(res.data);
    } catch (err) {
      console.error('Error fetching guru:', err);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editMode) {
        await api.put(`/kelas/${selectedKelas.id}`, formData);
      } else {
        await api.post('/kelas', formData);
      }
      setShowModal(false);
      resetForm();
      fetchKelas();
    } catch (err) {
      alert(err.response?.data?.error || 'Terjadi kesalahan');
    }
  };

  const handleEdit = (kelasData) => {
    setSelectedKelas(kelasData);
    setFormData({
      nama_kelas: kelasData.nama_kelas,
      tingkat: kelasData.tingkat?.toString() || '10',
      wali_kelas_id: kelasData.wali_kelas_id || ''
    });
    setEditMode(true);
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Apakah Anda yakin ingin menghapus kelas ini?')) {
      try {
        await api.delete(`/kelas/${id}`);
        fetchKelas();
      } catch (err) {
        alert(err.response?.data?.error || 'Gagal menghapus kelas');
      }
    }
  };

  const resetForm = () => {
    setFormData({
      nama_kelas: '',
      tingkat: '10',
      wali_kelas_id: ''
    });
    setEditMode(false);
    setSelectedKelas(null);
  };

  // Sort kelas by tingkat
  const sortedKelas = [...kelas].sort((a, b) => a.tingkat - b.tingkat);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-800">Data Kelas</h1>
          <p className="text-sm sm:text-base text-gray-500">Kelola wali kelas</p>
        </div>
      </div>

      {/* Cards View */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-4 border-blue-500 border-t-transparent"></div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {sortedKelas.map(k => (
            <div key={k.id} className="bg-white rounded-lg shadow-sm p-6 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-2xl font-bold text-gray-800">Kelas {k.nama_kelas}</h3>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-gray-100">
                <div className="flex items-center gap-2 text-gray-600">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  <span className="text-sm">
                    {k.wali_kelas_nama || 'Belum ada wali kelas'}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-gray-600 mt-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
                  </svg>
                  <span className="text-sm">{k.jumlah_siswa || 0} siswa</span>
                </div>
              </div>
              <div className="mt-4">
                <button
                  onClick={() => handleEdit(k)}
                  className="w-full px-3 py-2 text-sm text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100"
                >
                  Set Wali Kelas
                </button>
              </div>
            </div>
          ))}
          {kelas.length === 0 && (
            <div className="bg-white rounded-lg shadow-sm p-12 text-center text-gray-500">
              Tidak ada data kelas
            </div>
          )}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-800">
                Set Wali Kelas
              </h2>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600">Kelas: <span className="font-semibold text-gray-800">{selectedKelas?.nama_kelas}</span></p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Wali Kelas</label>
                <select
                  value={formData.wali_kelas_id}
                  onChange={(e) => setFormData({...formData, wali_kelas_id: e.target.value})}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Pilih Wali Kelas</option>
                  {guru.map(g => (
                    <option key={g.id} value={g.id}>{g.nama}</option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => { setShowModal(false); resetForm(); }}
                  className="px-4 py-2 border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
                >
                  {editMode ? 'Update' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManajemenKelas;
