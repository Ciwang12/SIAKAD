import { useState, useEffect } from 'react';
import api from '../services/api';

const ManajemenGuru = () => {
  const [guru, setGuru] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showMapelModal, setShowMapelModal] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [selectedGuru, setSelectedGuru] = useState(null);
  const [mapelList, setMapelList] = useState([]);
  const [kelasList, setKelasList] = useState([]);
  const [tahunAjaran, setTahunAjaran] = useState([]);
  const [guruMapel, setGuruMapel] = useState([]);

  const [formData, setFormData] = useState({
    nip: '',
    nama: '',
    jenis_kelamin: '',
    tempat_lahir: '',
    tanggal_lahir: '',
    alamat: '',
    telepon: '',
    email: '',
    jabatan: '',
    username: '',
    password: '',
    status: 'Aktif'
  });

  const [mapelForm, setMapelForm] = useState({
    mapel_id: '',
    kelas_id: '',
    tahun_ajaran_id: ''
  });

  useEffect(() => {
    fetchGuru();
    fetchMapel();
    fetchKelas();
    fetchTahunAjaran();
  }, []);

  const fetchGuru = async () => {
    try {
      setLoading(true);
      const res = await api.get('/guru');
      setGuru(res.data);
    } catch (err) {
      console.error('Error fetching guru:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchMapel = async () => {
    try {
      const res = await api.get('/mapel');
      setMapelList(res.data);
    } catch (err) {
      console.error('Error fetching mapel:', err);
    }
  };

  const fetchKelas = async () => {
    try {
      const res = await api.get('/kelas');
      setKelasList(res.data);
    } catch (err) {
      console.error('Error fetching kelas:', err);
    }
  };

  const fetchTahunAjaran = async () => {
    try {
      const res = await api.get('/tahun-ajaran');
      setTahunAjaran(res.data);
    } catch (err) {
      console.error('Error fetching tahun ajaran:', err);
    }
  };

  const fetchGuruMapel = async (guruId) => {
    try {
      const res = await api.get(`/guru-mapel/guru/${guruId}`);
      setGuruMapel(res.data);
    } catch (err) {
      console.error('Error fetching guru mapel:', err);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editMode) {
        await api.put(`/guru/${selectedGuru.id}`, formData);
      } else {
        await api.post('/guru', formData);
      }
      setShowModal(false);
      resetForm();
      fetchGuru();
    } catch (err) {
      alert(err.response?.data?.error || 'Terjadi kesalahan');
    }
  };

  const handleEdit = (guruData) => {
    setSelectedGuru(guruData);
    setFormData({
      ...guruData,
      tanggal_lahir: guruData.tanggal_lahir ? guruData.tanggal_lahir.split('T')[0] : '',
      username: guruData.username || '',
      password: ''
    });
    setEditMode(true);
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Apakah Anda yakin ingin menghapus guru ini?')) {
      try {
        await api.delete(`/guru/${id}`);
        fetchGuru();
      } catch (err) {
        alert(err.response?.data?.error || 'Gagal menghapus guru');
      }
    }
  };

  const handleManageMapel = (guruData) => {
    setSelectedGuru(guruData);
    fetchGuruMapel(guruData.id);
    setShowMapelModal(true);
  };

  const handleAddMapel = async (e) => {
    e.preventDefault();
    try {
      await api.post('/guru-mapel', {
        guru_id: selectedGuru.id,
        ...mapelForm
      });
      fetchGuruMapel(selectedGuru.id);
      setMapelForm({ mapel_id: '', kelas_id: '', tahun_ajaran_id: '' });
    } catch (err) {
      alert(err.response?.data?.error || 'Gagal menambah mapel');
    }
  };

  const handleDeleteMapel = async (id) => {
    try {
      await api.delete(`/guru-mapel/${id}`);
      fetchGuruMapel(selectedGuru.id);
    } catch (err) {
      alert(err.response?.data?.error || 'Gagal menghapus mapel');
    }
  };

  const resetForm = () => {
    setFormData({
      nip: '',
      nama: '',
      jenis_kelamin: '',
      tempat_lahir: '',
      tanggal_lahir: '',
      alamat: '',
      telepon: '',
      email: '',
      jabatan: '',
      username: '',
      password: '',
      status: 'Aktif'
    });
    setEditMode(false);
    setSelectedGuru(null);
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-800">Data Guru</h1>
          <p className="text-sm sm:text-base text-gray-500">Kelola data guru dan penugasan mata pelajaran</p>
        </div>
        <button
          onClick={() => { resetForm(); setShowModal(true); }}
          className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors flex items-center gap-2"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
          Tambah Guru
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
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Guru</th>
                  <th className="hidden md:table-cell px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">NIP</th>
                  <th className="hidden lg:table-cell px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Jabatan</th>
                  <th className="hidden sm:table-cell px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Telepon</th>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-3 sm:px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Aksi</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {guru.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-6 py-12 text-center text-gray-500">
                      Tidak ada data guru
                    </td>
                  </tr>
                ) : (
                  guru.map((g) => (
                    <tr key={g.id} className="hover:bg-gray-50">
                      <td className="px-3 sm:px-6 py-3 sm:py-4">
                        <div className="flex items-center gap-2 sm:gap-3">
                          <div className="w-8 h-8 sm:w-10 sm:h-10 bg-emerald-100 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0">
                            {g.foto_url ? (
                              <img src={`http://localhost:5000${g.foto_url}`} alt={g.nama} className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-emerald-600 font-semibold text-sm sm:text-base">{g.nama.charAt(0)}</span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-medium text-gray-900 text-sm sm:text-base truncate">{g.nama}</div>
                            <div className="text-xs sm:text-sm text-gray-500 truncate">{g.email || '-'}</div>
                          </div>
                        </div>
                      </td>
                      <td className="hidden md:table-cell px-6 py-4 text-gray-500">{g.nip || '-'}</td>
                      <td className="hidden lg:table-cell px-6 py-4 text-gray-500">{g.jabatan || 'Guru'}</td>
                      <td className="hidden sm:table-cell px-6 py-4 text-gray-500">{g.telepon || '-'}</td>
                      <td className="px-3 sm:px-6 py-3 sm:py-4">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          g.status === 'Aktif' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                        }`}>
                          {g.status}
                        </span>
                      </td>
                      <td className="px-3 sm:px-6 py-3 sm:py-4 text-right">
                        <div className="flex items-center justify-end gap-1 sm:gap-2">
                          <button
                            onClick={() => handleManageMapel(g)}
                            className="p-1.5 sm:px-2 sm:py-1 text-purple-600 hover:bg-purple-50 rounded transition-colors"
                            title="Kelola Mapel"
                          >
                            <svg className="w-4 h-4 sm:hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                            </svg>
                            <span className="hidden sm:inline text-sm">Mapel</span>
                          </button>
                          <button
                            onClick={() => handleEdit(g)}
                            className="p-1.5 sm:px-2 sm:py-1 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                            title="Edit"
                          >
                            <svg className="w-4 h-4 sm:hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                            <span className="hidden sm:inline text-sm">Edit</span>
                          </button>
                          <button
                            onClick={() => handleDelete(g.id)}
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

      {/* Add/Edit Guru Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-800">
                {editMode ? 'Edit Guru' : 'Tambah Guru Baru'}
              </h2>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">NIP</label>
                  <input
                    type="text"
                    value={formData.nip}
                    onChange={(e) => setFormData({...formData, nip: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nama Lengkap *</label>
                  <input
                    type="text"
                    value={formData.nama}
                    onChange={(e) => setFormData({...formData, nama: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Jenis Kelamin</label>
                  <select
                    value={formData.jenis_kelamin}
                    onChange={(e) => setFormData({...formData, jenis_kelamin: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Pilih</option>
                    <option value="Laki-laki">Laki-laki</option>
                    <option value="Perempuan">Perempuan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Jabatan</label>
                  <input
                    type="text"
                    value={formData.jabatan}
                    onChange={(e) => setFormData({...formData, jabatan: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="cth: Guru Matematika"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tempat Lahir</label>
                  <input
                    type="text"
                    value={formData.tempat_lahir}
                    onChange={(e) => setFormData({...formData, tempat_lahir: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tanggal Lahir</label>
                  <input
                    type="date"
                    value={formData.tanggal_lahir}
                    onChange={(e) => setFormData({...formData, tanggal_lahir: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Telepon</label>
                  <input
                    type="text"
                    value={formData.telepon}
                    onChange={(e) => setFormData({...formData, telepon: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({...formData, email: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Alamat</label>
                  <textarea
                    value={formData.alamat}
                    onChange={(e) => setFormData({...formData, alamat: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                    rows="2"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Username (untuk login) {editMode && <span className="text-gray-400 text-xs">- kosongkan jika tidak diubah</span>}
                  </label>
                  <input
                    type="text"
                    value={formData.username}
                    onChange={(e) => setFormData({...formData, username: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder={editMode ? 'Kosongkan jika tidak diubah' : ''}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Password {editMode && <span className="text-gray-400 text-xs">- kosongkan jika tidak diubah</span>}
                  </label>
                  <input
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData({...formData, password: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder={editMode ? 'Kosongkan jika tidak diubah' : ''}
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

      {/* Manage Mapel Modal */}
      {showMapelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-800">
                Penugasan Mapel - {selectedGuru?.nama}
              </h2>
            </div>
            <div className="p-6 space-y-4">
              {/* Add Mapel Form */}
              <form onSubmit={handleAddMapel} className="bg-gray-50 p-4 rounded-lg space-y-3">
                <h3 className="font-medium text-gray-700">Tambah Penugasan</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <select
                    value={mapelForm.mapel_id}
                    onChange={(e) => setMapelForm({...mapelForm, mapel_id: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
                    required
                  >
                    <option value="">Pilih Mapel</option>
                    {mapelList.map(m => (
                      <option key={m.id} value={m.id}>{m.nama_mapel}</option>
                    ))}
                  </select>
                  <select
                    value={mapelForm.kelas_id}
                    onChange={(e) => setMapelForm({...mapelForm, kelas_id: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
                  >
                    <option value="">Pilih Kelas</option>
                    {kelasList.map(k => (
                      <option key={k.id} value={k.id}>{k.nama_kelas}</option>
                    ))}
                  </select>
                  <select
                    value={mapelForm.tahun_ajaran_id}
                    onChange={(e) => setMapelForm({...mapelForm, tahun_ajaran_id: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
                    required
                  >
                    <option value="">Tahun Ajaran</option>
                    {tahunAjaran.map(t => (
                      <option key={t.id} value={t.id}>{t.tahun} - {t.semester}</option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 text-sm"
                >
                  Tambah
                </button>
              </form>

              {/* Current Mapel List */}
              <div>
                <h3 className="font-medium text-gray-700 mb-3">Penugasan Saat Ini</h3>
                {guruMapel.length === 0 ? (
                  <p className="text-gray-500 text-sm">Belum ada penugasan</p>
                ) : (
                  <div className="space-y-2">
                    {guruMapel.map(gm => (
                      <div key={gm.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div>
                          <span className="font-medium text-gray-800">{gm.nama_mapel}</span>
                          {gm.nama_kelas && (
                            <span className="text-gray-500 text-sm ml-2">({gm.nama_kelas})</span>
                          )}
                        </div>
                        <button
                          onClick={() => handleDeleteMapel(gm.id)}
                          className="text-red-600 hover:text-red-800 text-sm"
                        >
                          Hapus
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-4 border-t border-gray-200">
                <button
                  onClick={() => { setShowMapelModal(false); setSelectedGuru(null); setGuruMapel([]); }}
                  className="px-4 py-2 border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManajemenGuru;
