import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const ManajemenSiswa = () => {
  const { hasRole } = useAuth();
  const [siswa, setSiswa] = useState([]);
  const [kelas, setKelas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [selectedSiswa, setSelectedSiswa] = useState(null);
  const [search, setSearch] = useState('');
  const [filterKelas, setFilterKelas] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [uploadingFoto, setUploadingFoto] = useState(false);

  const [formData, setFormData] = useState({
    nis: '',
    nisn: '',
    nama: '',
    jenis_kelamin: '',
    tempat_lahir: '',
    tanggal_lahir: '',
    agama: '',
    alamat: '',
    telepon: '',
    email: '',
    nama_ayah: '',
    nama_ibu: '',
    telepon_ortu: '',
    kelas_id: '',
    status: 'Aktif',
    // Field tambahan untuk raport
    status_dalam_keluarga: '',
    anak_ke: '',
    sekolah_asal: '',
    tanggal_masuk: '',
    alamat_ortu: '',
    kelurahan_ortu: '',
    kecamatan_ortu: '',
    kabupaten_ortu: '',
    provinsi_ortu: '',
    pekerjaan_ayah: '',
    pekerjaan_ibu: '',
    nama_wali: '',
    alamat_wali: '',
    pekerjaan_wali: ''
  });

  useEffect(() => {
    fetchKelas();
  }, []);

  useEffect(() => {
    fetchSiswa();
  }, [currentPage, filterKelas, search]);

  const fetchSiswa = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: currentPage,
        limit: 10,
        ...(filterKelas && { kelas_id: filterKelas }),
        ...(search && { search })
      });
      const res = await api.get(`/siswa?${params}`);
      setSiswa(res.data.data);
      setTotalPages(res.data.totalPages);
    } catch (err) {
      console.error('Error fetching siswa:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchKelas = async () => {
    try {
      const res = await api.get('/kelas');
      setKelas(res.data);
    } catch (err) {
      console.error('Error fetching kelas:', err);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editMode) {
        await api.put(`/siswa/${selectedSiswa.id}`, formData);
      } else {
        await api.post('/siswa', formData);
      }
      setShowModal(false);
      resetForm();
      fetchSiswa();
    } catch (err) {
      alert(err.response?.data?.error || 'Terjadi kesalahan');
    }
  };

  const handleEdit = (siswaData) => {
    setSelectedSiswa(siswaData);
    setFormData({
      ...siswaData,
      tanggal_lahir: siswaData.tanggal_lahir ? siswaData.tanggal_lahir.split('T')[0] : '',
      tanggal_masuk: siswaData.tanggal_masuk ? siswaData.tanggal_masuk.split('T')[0] : ''
    });
    setEditMode(true);
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Apakah Anda yakin ingin menghapus siswa ini?')) {
      try {
        await api.delete(`/siswa/${id}`);
        fetchSiswa();
      } catch (err) {
        alert(err.response?.data?.error || 'Gagal menghapus siswa');
      }
    }
  };

  const handleUploadFoto = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file type
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif'];
    if (!validTypes.includes(file.type)) {
      alert('Hanya file gambar (JPG, PNG, GIF) yang diperbolehkan!');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      alert('Ukuran file maksimal 5MB!');
      return;
    }

    try {
      setUploadingFoto(true);
      const formDataUpload = new FormData();
      formDataUpload.append('foto', file);
      
      const res = await api.post(`/siswa/${selectedSiswa.id}/foto`, formDataUpload, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      // Update selectedSiswa with new foto_url
      setSelectedSiswa({ ...selectedSiswa, foto_url: res.data.foto_url });
      setFormData({ ...formData, foto_url: res.data.foto_url });
      fetchSiswa();
      alert('Foto berhasil diupload!');
    } catch (err) {
      alert(err.response?.data?.error || 'Gagal upload foto');
    } finally {
      setUploadingFoto(false);
    }
  };

  const resetForm = () => {
    setFormData({
      nis: '',
      nisn: '',
      nama: '',
      jenis_kelamin: '',
      tempat_lahir: '',
      tanggal_lahir: '',
      agama: '',
      alamat: '',
      telepon: '',
      email: '',
      nama_ayah: '',
      nama_ibu: '',
      telepon_ortu: '',
      kelas_id: '',
      status: 'Aktif',
      // Field tambahan untuk raport
      status_dalam_keluarga: '',
      anak_ke: '',
      sekolah_asal: '',
      tanggal_masuk: '',
      alamat_ortu: '',
      kelurahan_ortu: '',
      kecamatan_ortu: '',
      kabupaten_ortu: '',
      provinsi_ortu: '',
      pekerjaan_ayah: '',
      pekerjaan_ibu: '',
      nama_wali: '',
      alamat_wali: '',
      pekerjaan_wali: ''
    });
    setEditMode(false);
    setSelectedSiswa(null);
  };

  const canEdit = hasRole('sekretaris', 'kepala_sekolah');

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-800">Data Siswa</h1>
          <p className="text-sm sm:text-base text-gray-500">Kelola data siswa sekolah</p>
        </div>
        {canEdit && (
          <button
            onClick={() => { resetForm(); setShowModal(true); }}
            className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors flex items-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
            </svg>
            Tambah Siswa
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm p-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <input
              type="text"
              placeholder="Cari nama atau NIS..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
              className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div className="w-full md:w-48">
            <select
              value={filterKelas}
              onChange={(e) => { setFilterKelas(e.target.value); setCurrentPage(1); }}
              className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">Semua Kelas</option>
              {kelas.map((k) => (
                <option key={k.id} value={k.id}>{k.nama_kelas}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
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
                    <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Siswa</th>
                    <th className="hidden sm:table-cell px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">NIS</th>
                    <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Kelas</th>
                    <th className="hidden md:table-cell px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Jenis Kelamin</th>
                    <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                    {canEdit && (
                      <th className="px-3 sm:px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Aksi</th>
                    )}
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {siswa.length === 0 ? (
                    <tr>
                      <td colSpan={canEdit ? 6 : 5} className="px-6 py-12 text-center text-gray-500">
                        Tidak ada data siswa
                      </td>
                    </tr>
                  ) : (
                    siswa.map((s) => (
                      <tr key={s.id} className="hover:bg-gray-50">
                        <td className="px-3 sm:px-6 py-3 sm:py-4">
                          <div className="flex items-center gap-2 sm:gap-3">
                            <div className="w-8 h-8 sm:w-10 sm:h-10 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                              <span className="text-blue-600 font-semibold text-sm sm:text-base">{s.nama.charAt(0)}</span>
                            </div>
                            <div className="min-w-0">
                              <div className="font-medium text-gray-900 text-sm sm:text-base truncate">{s.nama}</div>
                              <div className="text-xs sm:text-sm text-gray-500 truncate">{s.email || '-'}</div>
                            </div>
                          </div>
                        </td>
                        <td className="hidden sm:table-cell px-6 py-4 text-gray-500">{s.nis}</td>
                        <td className="px-3 sm:px-6 py-3 sm:py-4 text-gray-500 text-sm sm:text-base">{s.nama_kelas || '-'}</td>
                        <td className="hidden md:table-cell px-6 py-4 text-gray-500">{s.jenis_kelamin || '-'}</td>
                        <td className="px-3 sm:px-6 py-3 sm:py-4">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            s.status === 'Aktif' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                          }`}>
                            {s.status}
                          </span>
                        </td>
                        {canEdit && (
                          <td className="px-3 sm:px-6 py-3 sm:py-4 text-right">
                            <div className="flex items-center justify-end gap-1 sm:gap-2">
                              <button
                                onClick={() => handleEdit(s)}
                                className="p-1.5 sm:px-2 sm:py-1 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                title="Edit"
                              >
                                <svg className="w-4 h-4 sm:hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                                <span className="hidden sm:inline text-sm">Edit</span>
                              </button>
                              <button
                                onClick={() => handleDelete(s.id)}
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
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
                <p className="text-sm text-gray-500">
                  Halaman {currentPage} dari {totalPages}
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="px-3 py-1 border border-gray-200 rounded-lg disabled:opacity-50"
                  >
                    Prev
                  </button>
                  <button
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="px-3 py-1 border border-gray-200 rounded-lg disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-800">
                {editMode ? 'Edit Siswa' : 'Tambah Siswa Baru'}
              </h2>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">NIS *</label>
                  <input
                    type="text"
                    value={formData.nis}
                    onChange={(e) => setFormData({...formData, nis: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">NISN</label>
                  <input
                    type="text"
                    value={formData.nisn}
                    onChange={(e) => setFormData({...formData, nisn: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="md:col-span-2">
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
                  <label className="block text-sm font-medium text-gray-700 mb-1">Kelas</label>
                  <select
                    value={formData.kelas_id}
                    onChange={(e) => setFormData({...formData, kelas_id: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Pilih Kelas</option>
                    {kelas.map((k) => (
                      <option key={k.id} value={k.id}>{k.nama_kelas}</option>
                    ))}
                  </select>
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
                  <label className="block text-sm font-medium text-gray-700 mb-1">Agama</label>
                  <select
                    value={formData.agama}
                    onChange={(e) => setFormData({...formData, agama: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Pilih</option>
                    <option value="Islam">Islam</option>
                    <option value="Kristen">Kristen</option>
                    <option value="Katolik">Katolik</option>
                    <option value="Hindu">Hindu</option>
                    <option value="Buddha">Buddha</option>
                    <option value="Konghucu">Konghucu</option>
                  </select>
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
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Alamat</label>
                  <textarea
                    value={formData.alamat}
                    onChange={(e) => setFormData({...formData, alamat: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                    rows="2"
                  />
                </div>

                {/* Upload Foto - hanya tampil saat edit */}
                {editMode && (
                  <div className="md:col-span-2 border-t border-gray-200 pt-4 mt-2">
                    <h3 className="font-semibold text-gray-700 mb-3">Foto Siswa</h3>
                    <div className="flex items-start gap-4">
                      <div className="w-24 h-32 bg-gray-100 border border-gray-300 rounded-lg overflow-hidden flex items-center justify-center">
                        {selectedSiswa?.foto_url ? (
                          <img 
                            src={`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}${selectedSiswa.foto_url}`}
                            alt="Foto Siswa"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="text-center text-gray-400 text-xs p-2">
                            <svg className="w-8 h-8 mx-auto mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                            Belum ada foto
                          </div>
                        )}
                      </div>
                      <div className="flex-1">
                        <label className="block">
                          <span className="sr-only">Pilih foto siswa</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/jpg,image/png,image/gif"
                            onChange={handleUploadFoto}
                            disabled={uploadingFoto}
                            className="block w-full text-sm text-gray-500
                              file:mr-4 file:py-2 file:px-4
                              file:rounded-lg file:border-0
                              file:text-sm file:font-semibold
                              file:bg-blue-50 file:text-blue-700
                              hover:file:bg-blue-100
                              disabled:opacity-50"
                          />
                        </label>
                        <p className="text-xs text-gray-500 mt-2">Format: JPG, PNG, GIF. Maksimal 5MB.</p>
                        {uploadingFoto && (
                          <p className="text-xs text-blue-600 mt-1">Mengupload foto...</p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nama Ayah</label>
                  <input
                    type="text"
                    value={formData.nama_ayah}
                    onChange={(e) => setFormData({...formData, nama_ayah: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nama Ibu</label>
                  <input
                    type="text"
                    value={formData.nama_ibu}
                    onChange={(e) => setFormData({...formData, nama_ibu: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Telepon Orang Tua</label>
                  <input
                    type="text"
                    value={formData.telepon_ortu}
                    onChange={(e) => setFormData({...formData, telepon_ortu: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* Section: Data Tambahan Siswa */}
                <div className="md:col-span-2 border-t border-gray-200 pt-4 mt-2">
                  <h3 className="font-semibold text-gray-700 mb-3">Data Tambahan untuk Raport</h3>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Status dalam Keluarga</label>
                  <select
                    value={formData.status_dalam_keluarga}
                    onChange={(e) => setFormData({...formData, status_dalam_keluarga: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Pilih</option>
                    <option value="Anak Kandung">Anak Kandung</option>
                    <option value="Anak Angkat">Anak Angkat</option>
                    <option value="Anak Tiri">Anak Tiri</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Anak Ke</label>
                  <input
                    type="number"
                    min="1"
                    value={formData.anak_ke}
                    onChange={(e) => setFormData({...formData, anak_ke: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Sekolah Asal</label>
                  <input
                    type="text"
                    value={formData.sekolah_asal}
                    onChange={(e) => setFormData({...formData, sekolah_asal: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tanggal Masuk Sekolah</label>
                  <input
                    type="date"
                    value={formData.tanggal_masuk}
                    onChange={(e) => setFormData({...formData, tanggal_masuk: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* Section: Alamat Orang Tua */}
                <div className="md:col-span-2 border-t border-gray-200 pt-4 mt-2">
                  <h3 className="font-semibold text-gray-700 mb-3">Alamat Orang Tua</h3>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Alamat Lengkap</label>
                  <textarea
                    value={formData.alamat_ortu}
                    onChange={(e) => setFormData({...formData, alamat_ortu: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                    rows="2"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Kelurahan/Desa</label>
                  <input
                    type="text"
                    value={formData.kelurahan_ortu}
                    onChange={(e) => setFormData({...formData, kelurahan_ortu: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Kecamatan</label>
                  <input
                    type="text"
                    value={formData.kecamatan_ortu}
                    onChange={(e) => setFormData({...formData, kecamatan_ortu: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Kabupaten/Kota</label>
                  <input
                    type="text"
                    value={formData.kabupaten_ortu}
                    onChange={(e) => setFormData({...formData, kabupaten_ortu: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Provinsi</label>
                  <input
                    type="text"
                    value={formData.provinsi_ortu}
                    onChange={(e) => setFormData({...formData, provinsi_ortu: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* Section: Pekerjaan Orang Tua */}
                <div className="md:col-span-2 border-t border-gray-200 pt-4 mt-2">
                  <h3 className="font-semibold text-gray-700 mb-3">Pekerjaan Orang Tua</h3>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Pekerjaan Ayah</label>
                  <input
                    type="text"
                    value={formData.pekerjaan_ayah}
                    onChange={(e) => setFormData({...formData, pekerjaan_ayah: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Pekerjaan Ibu</label>
                  <input
                    type="text"
                    value={formData.pekerjaan_ibu}
                    onChange={(e) => setFormData({...formData, pekerjaan_ibu: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* Section: Data Wali */}
                <div className="md:col-span-2 border-t border-gray-200 pt-4 mt-2">
                  <h3 className="font-semibold text-gray-700 mb-3">Data Wali (Jika Ada)</h3>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nama Wali</label>
                  <input
                    type="text"
                    value={formData.nama_wali}
                    onChange={(e) => setFormData({...formData, nama_wali: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Pekerjaan Wali</label>
                  <input
                    type="text"
                    value={formData.pekerjaan_wali}
                    onChange={(e) => setFormData({...formData, pekerjaan_wali: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Alamat Wali</label>
                  <textarea
                    value={formData.alamat_wali}
                    onChange={(e) => setFormData({...formData, alamat_wali: e.target.value})}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                    rows="2"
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
                      <option value="Lulus">Lulus</option>
                      <option value="Pindah">Pindah</option>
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
    </div>
  );
};

export default ManajemenSiswa;
