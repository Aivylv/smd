import { useWallet } from '../context/WalletContext.jsx';
import { CHAIN_NAME, shortenAddress } from '../utils/contract.js';

/**
 * Tombol koneksi dompet di navbar
 * Branch: feat/wallet-auth
 * PIC: Yoga Prasetyo Nurdzakki (20230140089)
 */
export default function WalletButton() {
  const {
    account,
    loading,
    error,
    hasMetaMask,
    isConnected,
    isWrongNetwork,
    connect,
    disconnect,
    switchChain,
  } = useWallet();

  if (!hasMetaMask) {
    return (
      <a className="btn" href="https://metamask.io/download/" target="_blank" rel="noreferrer">
        Pasang MetaMask
      </a>
    );
  }

  return (
    <div className="wallet-box">
      {isConnected ? (
        <>
          <span className="wallet-address" title={account}>
            {shortenAddress(account)}
          </span>
          {isWrongNetwork && (
            <button type="button" className="btn btn-warning" onClick={switchChain} disabled={loading}>
              {loading ? 'Mengalihkan...' : 'Ganti Jaringan'}
            </button>
          )}
          <button type="button" className="btn btn-outline" onClick={disconnect} disabled={loading}>
            Putuskan
          </button>
        </>
      ) : (
        <button type="button" className="btn" onClick={connect} disabled={loading}>
          {loading ? 'Menghubungkan...' : 'Hubungkan Wallet'}
        </button>
      )}

      {(error || isWrongNetwork) && (
        <span className="wallet-error" role="alert">
          {error || `Jaringan salah. Pindah ke ${CHAIN_NAME}.`}
        </span>
      )}
    </div>
  );
}