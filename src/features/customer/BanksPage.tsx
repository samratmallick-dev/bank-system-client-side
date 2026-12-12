import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useApiData } from "@/hooks/useApiData";
import { banksApi } from "@/services/banks.api";
import { LoadingRows } from "@/components/ui/StateViews";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useFeedback } from "@/contexts/feedback-context";
import { titleCaseEnum } from "@/lib/format";
import type { BankBranchView } from "@/types/bank";

export function BanksPage() {
  const { success, failure } = useFeedback();
  const [bankId, setBankId] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const banks = useApiData(
    () => banksApi.list().then((data) => data.banks),
    [],
  );
  const branches = useApiData(
    () =>
      bankId
        ? banksApi.branches(bankId).then((data) => data.branches)
        : Promise.resolve([]),
    [bankId],
  );

  useEffect(() => {
    if (!copiedId) return;
    const timer = window.setTimeout(() => setCopiedId(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copiedId]);

  async function copyIfsc(branch: BankBranchView) {
    try {
      await navigator.clipboard.writeText(branch.ifscCode);
      setCopiedId(branch.id);
      success("IFSC code copied.");
    } catch {
      failure("Could not copy the IFSC code. Please copy it manually.");
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Banks and branches</h1>
          <p className="page-sub">
            The active banks and branches available when opening an account.
          </p>
        </div>
        <Link to="/app/accounts/new" className="btn btn-primary">
          Open an account
        </Link>
      </div>

      <div className="split">
        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Banks</h2>
          </div>
          {banks.loading ? <LoadingRows rows={4} /> : null}
          {banks.error ? (
            <div className="empty" role="alert">
              <p className="empty-title">Banks could not be loaded</p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={banks.reload}
              >
                Try again
              </button>
            </div>
          ) : null}
          {banks.data && !banks.data.length ? (
            <div className="empty">
              <p className="empty-title">No active banks</p>
              <p>Ask the bank administrator to add one.</p>
            </div>
          ) : null}
          {banks.data && banks.data.length ? (
            <table className="data-table" data-cards="true">
              <thead>
                <tr>
                  <th scope="col">Bank</th>
                  <th scope="col">Code</th>
                  <th scope="col">Supported products</th>
                  <th scope="col">
                    <span className="visually-hidden">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {banks.data.map((bank) => (
                  <tr
                    key={bank.id}
                    data-clickable="true"
                    data-selected={bankId === bank.id ? "true" : undefined}
                  >
                    <td data-label="Bank">{bank.name}</td>
                    <td data-label="Code">{bank.code}</td>
                    <td className="small muted" data-label="Supported products">
                      {bank.supportedAccountTypes.map(titleCaseEnum).join(", ")}
                    </td>
                    <td className="num" data-label="Action">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        aria-pressed={bankId === bank.id}
                        onClick={() => setBankId(bank.id)}
                      >
                        Branches
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
        </section>

        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Branches</h2>
            <span className="section-note">
              {bankId ? "Active branches" : "Choose a bank"}
            </span>
          </div>
          {!bankId ? (
            <div className="empty">
              <p className="empty-title">No bank selected</p>
              <p>Choose a bank to see its branches and IFSC codes.</p>
            </div>
          ) : branches.loading ? (
            <LoadingRows rows={3} />
          ) : branches.data && branches.data.length ? (
            <ul className="link-list">
              {branches.data.map((branch) => (
                <li key={branch.id}>
                  <span>
                    <strong>{branch.name}</strong>
                    <span className="row-sub">
                      {branch.address.city}, {branch.address.state}
                    </span>
                    <span className="row-sub">
                      {branch.ifscCode}{" "}
                      <button
                        type="button"
                        className="btn btn-quiet btn-sm"
                        aria-label={
                          copiedId === branch.id ? "Copied!" : "Copy IFSC code"
                        }
                        title={
                          copiedId === branch.id ? "Copied!" : "Copy IFSC code"
                        }
                        onClick={() => void copyIfsc(branch)}
                      >
                        {copiedId === branch.id ? "Copied!" : "Copy"}
                      </button>
                      {copiedId === branch.id ? (
                        <span className="small muted" role="status">
                          IFSC code copied
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <StatusBadge tone="success">Active</StatusBadge>
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty">
              <p className="empty-title">No active branches</p>
              <p>This bank has no active branches yet.</p>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
