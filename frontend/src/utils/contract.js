import { ethers } from 'ethers';
import contractArtifact from '../abi/MusicRoyalty.json';

export const RPC_URL = import.meta.env.VITE_RPC_URL || 'http://10.64.24.101:8585';
export const CHAIN_ID = Number(import.meta.env.VITE_CHAIN_ID || 1912);
export const HEX_CHAIN_ID = `0x${CHAIN_ID.toString(16)}`;
export const CHAIN_NAME = import.meta.env.VITE_CHAIN_NAME || 'Jaringan Blockchain TI UMY';

export const CONTRACT_ADDRESS =
  import.meta.env.VITE_CONTRACT_ADDRESS || '0x0000000000000000000000000000000000000000';

export const CONTRACT_ABI = contractArtifact.abi || [];

export function shortenAddress(address) {
  if (!address) return '';
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export async function getCurrentChainId() {
  if (!window.ethereum) return null;
  const hexChainId = await window.ethereum.request({ method: 'eth_chainId' });
  return Number(hexChainId);
}

export async function switchNetwork() {
  if (!window.ethereum) {
    throw new Error('MetaMask belum terpasang di browser Anda.');
  }

  const currentChainId = await getCurrentChainId();
  if (currentChainId === CHAIN_ID) {
    return true;
  }

  try {
    await window.ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: HEX_CHAIN_ID }],
    });
    return true;
  } catch (err) {
    // 4902 = jaringan belum ada di MetaMask (di mobile kodenya bisa terbungkus)
    if (err?.code === 4902 || err?.data?.originalError?.code === 4902) {
      await window.ethereum.request({
        method: 'wallet_addEthereumChain',
        params: [
          {
            chainId: HEX_CHAIN_ID,
            chainName: CHAIN_NAME,
            rpcUrls: [RPC_URL],
            nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
          },
        ],
      });
      return true;
    }
    throw err;
  }
}

export function getWalletErrorMessage(err) {
  if (err?.code === 4001) return 'Permintaan ditolak di MetaMask.';
  if (err?.code === -32002) return 'Masih ada permintaan tertunda. Buka MetaMask untuk menyelesaikannya.';
  if (/https/i.test(err?.message || '')) {
    return `MetaMask menolak RPC http. Tambahkan jaringan manual: RPC ${RPC_URL}, Chain ID ${CHAIN_ID}.`;
  }
  return err?.message || 'Gagal menghubungkan MetaMask.';
}

export async function disconnectWallet() {
  try {
    await window.ethereum?.request({
      method: 'wallet_revokePermissions',
      params: [{ eth_accounts: {} }],
    });
  } catch {
    // MetaMask versi lama belum mendukung; aplikasi tetap dianggap logout
  }
}

export async function connectWallet() {
  if (!window.ethereum) {
    throw new Error('MetaMask belum terpasang di browser Anda.');
  }

  // Minta akun dulu, baru pindah jaringan
  const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });

  if (!accounts || accounts.length === 0) {
    throw new Error('Tidak ada akun yang dipilih di MetaMask.');
  }

  // Tetap izinkan wallet terhubung meski pindah/tambah jaringan ditolak MetaMask
  // (mis. RPC http:// ditolak wallet_addEthereumChain)
  let networkError = null;
  try {
    await switchNetwork();
  } catch (err) {
    networkError = err;
  }

  // Provider dibuat setelah percobaan pindah jaringan agar ethers membaca chainId terbaru
  const provider = new ethers.BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();
  const chainId = await getCurrentChainId();

  return {
    provider,
    signer,
    address: accounts[0],
    chainId,
    networkError,
  };
}

export async function getContract(withSigner = false) {
  if (!window.ethereum) {
    throw new Error('MetaMask belum terpasang di browser Anda.');
  }

  // Transaksi (mint, bayar royalti) wajib di jaringan yang benar
  if (withSigner) await switchNetwork();

  const provider = new ethers.BrowserProvider(window.ethereum);
  const runner = withSigner ? await provider.getSigner() : provider;

  return new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, runner);
}