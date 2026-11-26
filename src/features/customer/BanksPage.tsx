import { useState } from "react";
import { Link } from "react-router-dom";
import { useApiData } from "@/hooks/useApiData";
import { banksApi } from "@/services/banks.api";
import { LoadingRows } from "@/components/ui/StateViews";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { titleCaseEnum } from "@/lib/format";

export function BanksPage() {
  const [bankId, setBankId] = useState("");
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

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Banks and branches</h1>
          <p className="page-sub">
            The active banks and branches available when opening an account.
          </p>
        </div>
        <Link to="/app/accounts/new" className="btn btn-secondary">
          Open an account
        </Link>
      </div>

      <div className="split">
        <section className="section" style={{ marginTop: 0 }}>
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
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Bank</th>
                  <th scope="col">Code</th>
                  <th scope="col">Supported products</th>
                  <th scope="col">
                    <span className="visually-hidden">Select</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {banks.data.map((bank) => (
                  <tr key={bank.id} data-clickable="true">
                    <td>{bank.name}</td>
                    <td>{bank.code}</td>
                    <td className="small muted">
                      {bank.supportedAccountTypes.map(titleCaseEnum).join(", ")}
                    </td>
                    <td className="num">
                      <button
                        type="button"
                        className="btn btn-quiet btn-sm"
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

        <section className="section" style={{ marginTop: 0 }}>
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
                    <span className="row-sub">{branch.ifscCode}</span>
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
