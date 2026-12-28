
/**
 * Halaman Detail Lagu
 * Branch: feat/song-detail (info hak cipta, tabel kolaborator, simulasi dana, tautan explorer)
 *         feat/smart-contract (komponen pembayaran otomatis PayRoyaltyForm)
 * PIC: Muhammad Islam (20230140220) & Damar Sadewa Putra Purwanta (20230140110)
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ethers } from 'ethers';
import RoyaltyTable from '../components/RoyaltyTable';
import PayRoyaltyForm from '../components/PayRoyaltyForm';
import {
  formatIpfsUrl,
  getExplorerUrl,
  getReadOnlyContract,
} from '../utils/contract';

function normalizeSong(rawSong, rawCollabs, tokenId) {
  const title = rawSong?.title ?? `Song #${tokenId}`;
  const artist = rawSong?.artist ?? '';
  const genre = rawSong?.genre ?? '';
  const description = rawSong?.description ?? '';
  const audioUri = rawSong?.audioURI ?? rawSong?.audioUri ?? '';
  const coverUri = rawSong?.coverURI ?? rawSong?.coverUri ?? '';
  const creator = rawSong?.creator ?? '';

  const collaborators = Array.from(rawCollabs || []).map((c) => {
    const wallet = c?.wallet ?? c?.account ?? c?.[0] ?? '';
    const role = c?.role ?? c?.[1] ?? 'Kolaborator';
    const shareBps = Number(c?.shareBps ?? c?.bps ?? c?.share ?? c?.[2] ?? 0);
    return {
      // Bentuk untuk PayRoyaltyForm
      wallet,
      role,
      shareBps,
      // Bentuk untuk RoyaltyTable
      account: wallet,
      bps: shareBps,
    };
  });

  return {
    tokenId: rawSong?.tokenId?.toString?.() ?? String(tokenId),
    title,
    artist,
    genre,
    description,
    creator,
    audioUrl: formatIpfsUrl(audioUri),
    coverUrl: formatIpfsUrl(coverUri),
    collaborators,
  };
}

export default function SongDetail() {
  const { tokenId } = useParams();

  const [song, setSong] = useState(null);
  const [simulationEth, setSimulationEth] = useState("0.1");
  const [previewAmountsWei, setPreviewAmountsWei] = useState([]);
  const [loading, setLoading] = useState(true);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [error, setError] = useState("");

  const contractAddress = import.meta.env.VITE_CONTRACT_ADDRESS;
  const explorerBaseUrl = import.meta.env.VITE_EXPLORER_URL || "";

  useEffect(() => {
    let active = true;

    async function fetchSong() {
      setLoading(true);
      setError("");
      try {
        const contract = await getReadOnlyContract();
        const [rawSong, rawCollabs] = await Promise.all([
          contract.getSong(tokenId),
          contract.getCollaborators(tokenId),
        ]);
        if (!active) return;
        setSong(normalizeSong(rawSong, rawCollabs, tokenId));
      } catch (err) {
        if (!active) return;
        setError(err?.shortMessage || err?.message || "Gagal memuat detail lagu.");
      } finally {
        if (active) setLoading(false);
      }
    }

    if (tokenId !== undefined) {
      fetchSong();
    }

    return () => {
      active = false;
    };
  }, [tokenId]);

  useEffect(() => {
    let active = true;

    async function runPreviewSplit() {
      if (!song || tokenId === undefined) return;
      const numeric = Number(simulationEth);
      if (!simulationEth || Number.isNaN(numeric) || numeric <= 0) {
        setPreviewAmountsWei([]);
        return;
      }

      setPreviewLoading(true);
      try {
        const contract = await getReadOnlyContract();
        const amountWei = ethers.parseEther(simulationEth);
        const result = await contract.previewSplit(tokenId, amountWei);
        if (!active) return;

        const amounts = Array.isArray(result)
          ? result
          : Array.isArray(result?.amounts)
          ? result.amounts
          : [];
        setPreviewAmountsWei(amounts);
      } catch {
        if (!active) return;
        setPreviewAmountsWei([]);
      } finally {
        if (active) setPreviewLoading(false);
      }
    }

    const timer = setTimeout(runPreviewSplit, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [song, tokenId, simulationEth]);

  const contractExplorerUrl = useMemo(
    () => getExplorerUrl('address', contractAddress),
    [contractAddress]
  );

  const creatorExplorerUrl = useMemo(
    () => getExplorerUrl('address', song?.creator),
    [song?.creator]
  );

  if (loading) {
    return <div className="p-6 text-sm text-neutral-400">Memuat detail lagu #{tokenId}...</div>;
  }

  if (error) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-6">
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200">
          {error}
        </div>
        <Link to="/" className="text-sm underline">
          Kembali ke Katalog
        </Link>
      </div>
    );
  }

  if (!song) return null;

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/" className="text-sm text-neutral-400 hover:text-white">
          ← Kembali ke Katalog
        </Link>
        <div className="flex flex-wrap gap-4 text-sm">
          {contractExplorerUrl && (
            <a
              href={contractExplorerUrl}
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              Kontrak di Explorer
            </a>
          )}
          {creatorExplorerUrl && (
            <a
              href={creatorExplorerUrl}
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              Kreator di Explorer
            </a>
          )}
        </div>
      </div>

      <section className="grid gap-6 rounded-2xl border border-neutral-800 p-5 md:grid-cols-[240px_1fr]">
        <div className="aspect-square overflow-hidden rounded-xl bg-neutral-900">
          {song.coverUrl ? (
            <img
              src={song.coverUrl}
              alt={song.title}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-neutral-500">
              No Cover
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-neutral-400">
              Token #{song.tokenId}
            </p>
            <h1 className="text-2xl font-semibold">{song.title}</h1>
            <p className="mt-1 break-all font-mono text-xs text-neutral-400">
              Kreator: {song.artist || "-"}
            </p>
          </div>

          {song.audioUrl && (
            <audio controls src={song.audioUrl} className="w-full" />
          )}

          <div className="space-y-1.5 pt-2">
            <label htmlFor="sim-eth" className="block text-sm font-medium">
              Simulasi Pembagian Dana (ETH)
            </label>
            <input
              id="sim-eth"
              type="number"
              step="0.01"
              min="0"
              value={simulationEth}
              onChange={(e) => setSimulationEth(e.target.value)}
              className="w-full max-w-xs rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm"
            />
            {previewLoading && (
              <p className="text-xs text-neutral-400">Menghitung previewSplit...</p>
            )}
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Kredit Kolaborator & Simulasi Royalti</h2>
        <RoyaltyTable
          collaborators={song.collaborators}
          previewAmountsWei={previewAmountsWei}
          simulationEth={simulationEth}
          explorerBaseUrl={explorerBaseUrl}
        />
      </section>

      <section className="space-y-3 rounded-2xl border border-neutral-800 p-5">
        <h2 className="text-lg font-semibold">Bayar Royalti</h2>
        <PayRoyaltyForm
          tokenId={song.tokenId}
          collaborators={song.collaborators}
        />
      </section>
    </div>
  );
}