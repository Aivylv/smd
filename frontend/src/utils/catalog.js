import { getReadOnlyContract, formatIpfsUrl } from './contract';

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

// Data contoh untuk uji tampilan saat belum terhubung ke jaringan kampus.
const MOCK_SONGS = [
  {
    tokenId: '1',
    title: 'Lagu Contoh Pertama',
    artist: 'Artis Contoh',
    genre: 'Pop',
    audioUrl: '',
    coverUrl: '',
    creator: '0x1111111111111111111111111111111111111111',
    collaborators: ['0x1111111111111111111111111111111111111111'],
  },
  {
    tokenId: '2',
    title: 'Lagu Contoh Kedua',
    artist: 'Artis Contoh 2',
    genre: 'Rock',
    audioUrl: '',
    coverUrl: '',
    creator: '0x2222222222222222222222222222222222222222',
    collaborators: ['0x2222222222222222222222222222222222222222'],
  },
];

// Ubah struct Song dari kontrak menjadi objek yang dipakai komponen.
// Nama field mengikuti ABI: audioURI dan coverURI.
export function normalizeSong(raw) {
  return {
    tokenId: raw.tokenId.toString(),
    title: raw.title,
    artist: raw.artist,
    genre: raw.genre,
    audioUrl: formatIpfsUrl(raw.audioURI),
    coverUrl: formatIpfsUrl(raw.coverURI),
    creator: raw.creator,
  };
}

export async function fetchAllSongs() {
  if (USE_MOCK) return MOCK_SONGS;
  const contract = await getReadOnlyContract();
  const raw = await contract.getAllSongs();
  return raw.map(normalizeSong);
}

// getSongsByCollaborator hanya mengembalikan daftar tokenId,
// jadi detail setiap lagu diambil lewat getSong.
export async function fetchCollaboratorSongs(address) {
  if (USE_MOCK) {
    return MOCK_SONGS.filter((s) =>
      s.collaborators.some((a) => a.toLowerCase() === address.toLowerCase())
    );
  }
  const contract = await getReadOnlyContract();
  const ids = await contract.getSongsByCollaborator(address);
  const songs = await Promise.all(ids.map((id) => contract.getSong(id)));
  return songs.map(normalizeSong);
}

// Alamat wallet yang sudah terhubung, tanpa memunculkan popup MetaMask
export async function getConnectedAddress() {
  if (!window.ethereum) return null;
  const accounts = await window.ethereum.request({ method: 'eth_accounts' });
  return accounts[0] || null;
}