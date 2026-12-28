import { createContext, useContext, useEffect, useState } from 'react';
import {
  CHAIN_ID,
  connectWallet,
  disconnectWallet,
  getCurrentChainId,
  getWalletErrorMessage,
  switchNetwork,
} from '../utils/contract.js';

const LOGOUT_KEY = 'wallet:disconnected';
const WalletContext = createContext(null);

export function WalletProvider({ children }) {
  const [account, setAccount] = useState('');
  const [chainId, setChainId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const hasMetaMask = Boolean(window.ethereum);

  useEffect(() => {
    if (!window.ethereum) return;

    async function restore() {
      try {
        setChainId(await getCurrentChainId());
        if (localStorage.getItem(LOGOUT_KEY)) return;
        const accounts = await window.ethereum.request({ method: 'eth_accounts' });
        setAccount(accounts[0] || '');
      } catch {
        // Gagal memulihkan sesi: pengguna tinggal klik "Hubungkan Wallet"
      }
    }
    restore();

    const onAccounts = (accounts) => {
      setError('');
      setAccount(localStorage.getItem(LOGOUT_KEY) ? '' : accounts[0] || '');
    };
    const onChain = (hexChainId) => {
      setError('');
      setChainId(Number(hexChainId));
    };

    window.ethereum.on('accountsChanged', onAccounts);
    window.ethereum.on('chainChanged', onChain);
    return () => {
      window.ethereum.removeListener('accountsChanged', onAccounts);
      window.ethereum.removeListener('chainChanged', onChain);
    };
  }, []);

  async function run(action) {
    setLoading(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(getWalletErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  const connect = () =>
    run(async () => {
      const result = await connectWallet();
      localStorage.removeItem(LOGOUT_KEY);
      setAccount(result.address);
      setChainId(result.chainId);
      if (result.networkError) {
        setError(getWalletErrorMessage(result.networkError));
      }
    });

  const switchChain = () =>
    run(async () => {
      await switchNetwork();
      setChainId(await getCurrentChainId());
    });

  const disconnect = () =>
    run(async () => {
      localStorage.setItem(LOGOUT_KEY, '1');
      setAccount('');
      await disconnectWallet();
    });

  const value = {
    account,
    chainId,
    loading,
    error,
    hasMetaMask,
    isConnected: Boolean(account),
    isWrongNetwork: Boolean(account && chainId && chainId !== CHAIN_ID),
    connect,
    disconnect,
    switchChain,
  };

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (!context) throw new Error('useWallet harus dipakai di dalam <WalletProvider>.');
  return context;
}