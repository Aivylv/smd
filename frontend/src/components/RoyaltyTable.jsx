/**
 * RoyaltyTable
 * Branch: feat/song-detail
 * PIC: Muhammad Islam (20230140220)
 */
import { formatEther } from 'ethers';
import { getExplorerUrl, shortenAddress } from '../utils/contract';

export default function RoyaltyTable({
  collaborators = [],
  previewAmountsWei = [],
  simulationEth = '0.1',
}) {
  const totalBps = collaborators.reduce((acc, item) => acc + Number(item.bps || 0), 0);

  const getEstimatedEth = (item, index) => {
    if (Array.isArray(previewAmountsWei) && previewAmountsWei[index] !== undefined) {
      try {
        return Number(formatEther(previewAmountsWei[index])).toFixed(6);
      } catch {
        return '0.000000';
      }
    }

    const ethNum = Number(simulationEth);
    if (Number.isNaN(ethNum) || ethNum <= 0) return '0.000000';
    return ((ethNum * Number(item.bps || 0)) / 10000).toFixed(6);
  };

  if (!collaborators.length) {
    return (
      <div className="rounded-xl border border-neutral-800 p-4 text-sm text-neutral-400">
        Belum ada data kolaborator untuk lagu ini.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-neutral-800">
      <table className="w-full text-left text-sm">
        <thead className="bg-neutral-900 text-neutral-300">
          <tr>
            <th className="px-4 py-3">Kolaborator</th>
            <th className="px-4 py-3">Porsi (BPS)</th>
            <th className="px-4 py-3">Persentase</th>
            <th className="px-4 py-3">Estimasi Split ({simulationEth || 0} ETH)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-800">
          {collaborators.map((collab, idx) => {
            const bps = Number(collab.bps || 0);
            const pct = (bps / 100).toFixed(2);
            const url = getExplorerUrl('address', collab.account);

            return (
              <tr key={`${collab.account}-${idx}`} className="hover:bg-neutral-900/50">
                <td className="px-4 py-3 font-mono">
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="underline hover:opacity-80"
                      title={collab.account}
                    >
                      {shortenAddress(collab.account)}
                    </a>
                  ) : (
                    <span title={collab.account}>{shortenAddress(collab.account)}</span>
                  )}
                </td>
                <td className="px-4 py-3">{bps}</td>
                <td className="px-4 py-3">{pct}%</td>
                <td className="px-4 py-3 font-mono">{getEstimatedEth(collab, idx)} ETH</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot className="bg-neutral-900/70 font-medium">
          <tr>
            <td className="px-4 py-3">Total</td>
            <td className="px-4 py-3">{totalBps} bps</td>
            <td className="px-4 py-3">{(totalBps / 100).toFixed(2)}%</td>
            <td className="px-4 py-3 font-mono">{Number(simulationEth || 0).toFixed(6)} ETH</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}