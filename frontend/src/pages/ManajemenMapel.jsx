import { useState, useEffect } from 'react';
import api from '../services/api';

const ManajemenMapel = () => {
  const [mapel, setMapel] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [selectedMapel, setSelectedMapel] = useState(null);

  const [formData, setFormData] = useState({
    kode_mapel: '',
    nama_mapel: '',
    kelompok: '',
    kkm: 75,
    status: 'Aktif'
  });

  useEffect(() => {
    fetchMapel();
  }, []);

  const fetchMapel = async () => {
    try {
      setLoading(true);
      const res = await api.get('/mapel');
      setMapel(res.data);
    } catch (err) {
      console.error('Error fetching mapel:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editMode) {
        await api.put(`/mapel/${selectedMapel.id}`, formData);
      } else {
        await api.post('/mapel', formData);
      }
      setShowModal(false);
      resetForm();
      fetchMapel();
    } catch (err) {
      alert(err.response?.data?.error || 'Terjadi kesalahan');
    }
  };

  const handleEdit = (mapelData) => {
    setSelectedMapel(mapelData);
    setFormData({
      kode_mapel: mapelData.kode_mapel || '',
      nama_mapel: mapelData.nama_mapel,
      kelompok: mapelData.kelompok || '',
      kkm: mapelData.kkm || 75,
      status: mapelData.status || 'Aktif'
    });
    setEditMode(true);
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Apakah Anda yakin ingin menghapus mata pelajaran ini?')) {
      try {
        await api.delete(`/mapel/${id}`);
        fetchMapel();
      } catch (err) {
        alert(err.response?.data?.error || 'Gagal menghapus mata pelajaran');
      }
    }
  };

  const resetForm = () => {
    setFormData({
      kode_mapel: '',
      nama_mapel: '',
      kelompok: '',
      kkm: 75,
      status: 'Aktif'
    });
    setEditMode(false);
    setSelectedMapel(null);
  };

  const kelompokOptions = [
    { value: 'A', label: 'A - Muatan Nasional' },
    { value: 'B', label: 'B - Muatan Kewilayahan' },
    { value: 'C1', label: 'C1 - Dasar Bidang Keahlian' },
    { value: 'C2', label: 'C2 - Dasar Program Keahlian' },
    { value: 'C3', label: 'C3 - Kompetensi Keahlian' }
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-800">Mata Pelajaran</h1>
          <p className="text-sm sm:text-base text-gray-500">Kelola data mata pelajaran</p>
        </div>
        <button
          onClick={() => { resetForm(); setShowModal(true); }}
          className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors flex items-center gap-2"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
          Tambah Mapel
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-4 border-blue-500 border-t-transparent"></div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="hidden sm:table-cell px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Kode</th>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Nama Mapel</th>
                  <th className="hidden md:table-cell px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Kelompok</th>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">KKM</th>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-3 sm:px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Aksi</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {mapel.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-6 py-12 text-center text-gray-500">
                      Tidak ada data mata pelajaran
                    </td>
                  </tr>
                ) : (
                  mapel.map((m) => (
                    <tr key={m.id} className="hover:bg-gray-50">
                      <td className="hidden sm:table-cell px-6 py-4 font-mono text-sm text-gray-600">{m.kode_mapel || '-'}</td>
                      <td className="px-3 sm:px-6 py-3 sm:py-4">
                        <div className="min-w-0">
                          <div className="font-medium text-gray-900 text-sm sm:text-base">{m.nama_mapel}</div>
                          <div className="sm:hidden text-xs text-gray-500">{m.kelompok || '-'}</div>
                        </div>
                      </td>
                      <td className="hidden md:table-cell px-6 py-4 text-gray-500">{m.kelompok || '-'}</td>
                      <td className="px-3 sm:px-6 py-3 sm:py-4">
                        <span className="inline-flex px-2 py-1 bg-blue-100 text-blue-800 text-xs sm:text-sm font-medium rounded">
                          {m.kkm}
                        </span>
                      </td>
                      <td className="px-3 sm:px-6 py-3 sm:py-4">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          m.status === 'Aktif' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                        }`}>
                          {m.status}
                        </span>
                      </td>
                      <td className="px-3 sm:px-6 py-3 sm:py-4 text-right">
                        <div className="flex items-center justify-end gap-1 sm:gap-2">
                          <button
                            onClick={() => handleEdit(m)}
                            className="p-1.5 sm:px-2 sm:py-1 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                            title="Edit"
                          >
                            <svg className="w-4 h-4 sm:hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                            <span className="hidden sm:inline text-sm">Edit</span>
                          </button>
                          <button
                            onClick={() => handleDelete(m.id)}
                            className="p-1.5 sm:px-2 sm:py-1 text-red-600 hover:bg-red-50 rounded transition-colors"
                            title="Hapus"
                          >
                            <svg className="w-4 h-4 sm:hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                            <span className="hidden sm:inline text-sm">Hapus</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-800">
                {editMode ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran'}
              </h2>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Kode Mapel</label>
                <input
                  type="text"
                  value={formData.kode_mapel}
                  onChange={(e) => setFormData({...formData, kode_mapel: e.target.value})}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="cth: MTK"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nama Mata Pelajaran *</label>
                <input
                  type="text"
                  value={formData.nama_mapel}
                  onChange={(e) => setFormData({...formData, nama_mapel: e.target.value})}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Kelompok</label>
                <select
                  value={formData.kelompok}
                  onChange={(e) => setFormData({...formData, kelompok: e.target.value})}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Pilih Kelompok</option>
                  {kelompokOptions.map(k => (
                    <option key={k.value} value={k.value}>{k.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">KKM</label>
                <input
                  type="number"
                  value={formData.kkm}
                  onChange={(e) => setFormData({...formData, kkm: parseInt(e.target.value)})}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  min="0"
                  max="100"
                />
              </div>
              {editMode && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({...formData, status: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Tidak Aktif">Tidak Aktif</option>
                  </select>
                </div>
              )}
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

export default ManajemenMapel;
