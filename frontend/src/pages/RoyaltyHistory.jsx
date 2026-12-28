import { useState, useEffect, useCallback } from 'react';
import { ethers } from 'ethers';
import {
  getContract,
  shortenAddress,
  getWalletErrorMessage,
  CONTRACT_ADDRESS,
} from '../utils/contract';

const EXPLORER_URL = import.meta.env.VITE_EXPLORER_URL || '';

function formatDate(timestamp) {
  if (!timestamp) return '-';
  const date = new Date(Number(timestamp) * 1000);
  return date.toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function getExplorerTxUrl(txHash) {
  if (!EXPLORER_URL || !txHash) return '';
  return `${EXPLORER_URL.replace(/\/$/, '')}/tx/${txHash}`;
}

/**
 * Halaman Pembayaran & Riwayat Royalti
 * Branch: feat/royalty-history
 * PIC: Panji Pranantya Immadulhaq (20230140230)
 */
export default function RoyaltyHistory() {
  const [songs, setSongs] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // State filter lagu
  const [filterTokenId, setFilterTokenId] = useState('all');

  // State form pembayaran royalti
  const [selectedSongId, setSelectedSongId] = useState('');
  const [amount, setAmount] = useState('');
  const [paying, setPaying] = useState(false);
  const [payMessage, setPayMessage] = useState({ type: '', text: '', txHash: '' });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      if (!CONTRACT_ADDRESS || CONTRACT_ADDRESS === ethers.ZeroAddress) {
        setError('VITE_CONTRACT_ADDRESS belum diatur di file .env frontend.');
        setLoading(false);
        return;
      }

      const contract = await getContract(false);

      // 1. Ambil daftar lagu untuk memetakan tokenId -> judul & artis
      const allSongs = await contract.getAllSongs();
      const formattedSongs = allSongs.map((s) => ({
        tokenId: s.tokenId.toString(),
        title: s.title,
        artist: s.artist,
        totalRoyalty: s.totalRoyalty,
      }));
      setSongs(formattedSongs);

      if (formattedSongs.length > 0 && !selectedSongId) {
        setSelectedSongId(formattedSongs[0].tokenId);
      }

      const songMap = {};
      formattedSongs.forEach((s) => {
        songMap[s.tokenId] = s;
      });

      // 2. Query event RoyaltyPaid & RoyaltyDistributed dari blok awal hingga terbaru
      const [paidEvents, distributedEvents] = await Promise.all([
        contract.queryFilter(contract.filters.RoyaltyPaid(), 0, 'latest'),
        contract.queryFilter(contract.filters.RoyaltyDistributed(), 0, 'latest'),
      ]);

      // Kelompokkan distribusi berdasarkan transactionHash
      const distributionsByTx = {};
      distributedEvents.forEach((ev) => {
        const txHash = ev.transactionHash;
        if (!distributionsByTx[txHash]) {
          distributionsByTx[txHash] = [];
        }
        distributionsByTx[txHash].push({
          collaborator: ev.args.collaborator,
          role: ev.args.role,
          amount: ev.args.amount,
        });
      });

      // Gabungkan event RoyaltyPaid dengan rincian pembagiannya
      const records = paidEvents
        .map((ev) => {
          const tokenId = ev.args.tokenId.toString();
          const songInfo = songMap[tokenId];
          return {
            txHash: ev.transactionHash,
            blockNumber: ev.blockNumber,
            tokenId,
            songTitle: songInfo ? songInfo.title : `Lagu #${tokenId}`,
            songArtist: songInfo ? songInfo.artist : '-',
            payer: ev.args.payer,
            totalAmount: ev.args.totalAmount,
            timestamp: ev.args.timestamp,
            distributions: distributionsByTx[ev.transactionHash] || [],
          };
        })
        .sort((a, b) => Number(b.timestamp) - Number(a.timestamp));

      setHistory(records);
    } catch (err) {
      setError(getWalletErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [selectedSongId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handlePayRoyalty(e) {
    e.preventDefault();
    setPayMessage({ type: '', text: '', txHash: '' });

    if (!selectedSongId) {
      setPayMessage({ type: 'error', text: 'Pilih lagu terlebih dahulu.' });
      return;
    }

    const numericAmount = Number(amount);
    if (!amount || Number.isNaN(numericAmount) || numericAmount <= 0) {
      setPayMessage({ type: 'error', text: 'Masukkan nominal royalti lebih dari 0.' });
      return;
    }

    setPaying(true);
    try {
      const contract = await getContract(true);
      const valueWei = ethers.parseEther(amount.toString());

      const tx = await contract.payRoyalty(selectedSongId, { value: valueWei });
      setPayMessage({
        type: 'info',
        text: 'Transaksi dikirim, menunggu konfirmasi jaringan...',
        txHash: tx.hash,
      });

      await tx.wait();

      setPayMessage({
        type: 'success',
        text: 'Pembayaran royalti berhasil & telah didistribusikan ke kolaborator!',
        txHash: tx.hash,
      });
      setAmount('');

      // Muat ulang tabel riwayat setelah pembayaran berhasil
      await loadData();
    } catch (err) {
      setPayMessage({
        type: 'error',
        text: getWalletErrorMessage(err),
        txHash: '',
      });
    } finally {
      setPaying(false);
    }
  }

  const filteredHistory =
    filterTokenId === 'all'
      ? history
      : history.filter((item) => item.tokenId === filterTokenId);

  return (
    <section>
      <h1>Riwayat Royalti</h1>
      <p className="muted">
        Pantau seluruh transaksi pembayaran royalti, rincian distribusi otomatis ke kolaborator, dan kirim pembayaran baru langsung dari kontrak Payment Splitter.
      </p>

      {/* Form Pembayaran Royalti */}
      <div className="card" style={{ marginTop: '1rem', marginBottom: '1.5rem' }}>
        <h2 style={{ marginTop: 0 }}>Bayar Royalti Lagu</h2>
        <form onSubmit={handlePayRoyalty} style={{ display: 'grid', gap: '0.75rem', maxWidth: '480px' }}>
          <div>
            <label htmlFor="song-select" style={{ display: 'block', marginBottom: '0.25rem' }}>
              Pilih Lagu
            </label>
            <select
              id="song-select"
              value={selectedSongId}
              onChange={(e) => setSelectedSongId(e.target.value)}
              disabled={paying || songs.length === 0}
              style={{ width: '100%', padding: '0.5rem' }}
            >
              {songs.length === 0 ? (
                <option value="">Belum ada lagu terdaftar</option>
              ) : (
                songs.map((song) => (
                  <option key={song.tokenId} value={song.tokenId}>
                    #{song.tokenId} — {song.title} ({song.artist})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label htmlFor="royalty-amount" style={{ display: 'block', marginBottom: '0.25rem' }}>
              Nominal (ETH)
            </label>
            <input
              id="royalty-amount"
              type="number"
              step="any"
              min="0"
              placeholder="Contoh: 0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={paying || songs.length === 0}
              style={{ width: '100%', padding: '0.5rem' }}
            />
          </div>

          <button type="submit" disabled={paying || songs.length === 0}>
            {paying ? 'Memproses Transaksi...' : 'Bayar & Bagi Royalti'}
          </button>
        </form>

        {payMessage.text && (
          <div style={{ marginTop: '0.75rem' }}>
            <p
              style={{
                color:
                  payMessage.type === 'error'
                    ? '#ef4444'
                    : payMessage.type === 'success'
                    ? '#22c55e'
                    : 'inherit',
                margin: 0,
              }}
            >
              {payMessage.text}
            </p>
            {payMessage.txHash && (
              <p className="muted" style={{ margin: '0.25rem 0 0' }}>
                Tx Hash:{' '}
                {getExplorerTxUrl(payMessage.txHash) ? (
                  <a
                    href={getExplorerTxUrl(payMessage.txHash)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {shortenAddress(payMessage.txHash)}
                  </a>
                ) : (
                  <code>{shortenAddress(payMessage.txHash)}</code>
                )}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Tabel Riwayat Royalti */}
      <div className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem',
            marginBottom: '1rem',
          }}
        >
          <h2 style={{ margin: 0 }}>Riwayat Transaksi</h2>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <select
              value={filterTokenId}
              onChange={(e) => setFilterTokenId(e.target.value)}
              style={{ padding: '0.4rem' }}
            >
              <option value="all">Semua Lagu</option>
              {songs.map((song) => (
                <option key={song.tokenId} value={song.tokenId}>
                  #{song.tokenId} — {song.title}
                </option>
              ))}
            </select>
            <button type="button" onClick={loadData} disabled={loading}>
              {loading ? 'Memuat...' : 'Refresh'}
            </button>
          </div>
        </div>

        {error && (
          <p style={{ color: '#ef4444', marginTop: 0 }}>{error}</p>
        )}

        {loading ? (
          <p className="muted">Memuat riwayat royalti dari blockchain...</p>
        ) : filteredHistory.length === 0 ? (
          <p className="muted">Belum ada transaksi pembayaran royalti.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #334155' }}>
                  <th style={{ padding: '0.75rem' }}>Waktu</th>
                  <th style={{ padding: '0.75rem' }}>Lagu</th>
                  <th style={{ padding: '0.75rem' }}>Pembayar</th>
                  <th style={{ padding: '0.75rem' }}>Nominal</th>
                  <th style={{ padding: '0.75rem' }}>Rincian Pembagian</th>
                  <th style={{ padding: '0.75rem' }}>Tx Hash</th>
                </tr>
              </thead>
              <tbody>
                {filteredHistory.map((item) => {
                  const explorerUrl = getExplorerTxUrl(item.txHash);
                  return (
                    <tr key={`${item.txHash}-${item.tokenId}`} style={{ borderBottom: '1px solid #1e293b' }}>
                      <td style={{ padding: '0.75rem', whiteSpace: 'nowrap' }}>
                        {formatDate(item.timestamp)}
                      </td>
                      <td style={{ padding: '0.75rem' }}>
                        <div><strong>{item.songTitle}</strong></div>
                        <div className="muted" style={{ fontSize: '0.85rem' }}>
                          #{item.tokenId} • {item.songArtist}
                        </div>
                      </td>
                      <td style={{ padding: '0.75rem', fontFamily: 'monospace' }}>
                        {shortenAddress(item.payer)}
                      </td>
                      <td style={{ padding: '0.75rem', whiteSpace: 'nowrap' }}>
                        <strong>{ethers.formatEther(item.totalAmount)} ETH</strong>
                      </td>
                      <td style={{ padding: '0.75rem' }}>
                        {item.distributions.length === 0 ? (
                          <span className="muted">-</span>
                        ) : (
                          <ul style={{ margin: 0, paddingLeft: '1.1rem', fontSize: '0.9rem' }}>
                            {item.distributions.map((dist, idx) => (
                              <li key={`${item.txHash}-${idx}`}>
                                <strong>{dist.role || 'Kolaborator'}</strong> ({shortenAddress(dist.collaborator)}):{' '}
                                {ethers.formatEther(dist.amount)} ETH
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                      <td style={{ padding: '0.75rem', fontFamily: 'monospace', whiteSpace: 'nowrap' }}>
                        {explorerUrl ? (
                          <a href={explorerUrl} target="_blank" rel="noreferrer">
                            {shortenAddress(item.txHash)} ↗
                          </a>
                        ) : (
                          <span title={item.txHash}>{shortenAddress(item.txHash)}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
