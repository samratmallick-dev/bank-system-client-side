import { useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Field } from "@/components/ui/Field";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useApiData } from "@/hooks/useApiData";
import { useFeedback } from "@/contexts/feedback-context";
import { banksApi } from "@/services/banks.api";
import { toClientError } from "@/lib/errors";
import {
  createBankSchema,
  createBranchSchema,
  type CreateBankValues,
  type CreateBranchValues,
} from "@/schemas/bank";
import type { BankView } from "@/types/bank";

export function AdminBanksPage() {
  const { success, failure } = useFeedback();
  const banks = useApiData(
    () => banksApi.list().then((data) => data.banks),
    [],
  );
  const [bankId, setBankId] = useState("");
  const [statusTarget, setStatusTarget] = useState<{
    kind: "bank" | "branch";
    id: string;
    status: "ACTIVE" | "INACTIVE";
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const branches = useApiData(
    () =>
      bankId
        ? banksApi.branches(bankId).then((data) => data.branches)
        : Promise.resolve([]),
    [bankId],
  );

  const bankForm = useForm<CreateBankValues>({
    resolver: zodResolver(createBankSchema),
    defaultValues: { name: "", code: "", identifier: "" },
  });
  const branchForm = useForm<CreateBranchValues>({
    resolver: zodResolver(createBranchSchema),
    defaultValues: {
      bankId: "",
      name: "",
      code: "",
      ifscCode: "",
      address: {
        addressLine1: "",
        addressLine2: "",
        city: "",
        state: "",
        postalCode: "",
        country: "India",
      },
    },
  });
  const branchBankId = useWatch({
    control: branchForm.control,
    name: "bankId",
  });

  async function createBank(values: CreateBankValues) {
    try {
      await banksApi.createBank(values);
      success("Bank created.");
      bankForm.reset({ name: "", code: "", identifier: "" });
      await banks.reload();
    } catch (cause) {
      failure(toClientError(cause).message);
    }
  }

  async function createBranch(values: CreateBranchValues) {
    try {
      await banksApi.createBranch({
        ...values,
        address: {
          ...values.address,
          country: values.address.country || "India",
        },
      });
      success("Branch created.");
      branchForm.setValue("name", "");
      branchForm.setValue("code", "");
      branchForm.setValue("ifscCode", "");
      setBankId(values.bankId);
      await banks.reload();
    } catch (cause) {
      failure(toClientError(cause).message);
    }
  }

  async function changeStatus() {
    if (!statusTarget) return;
    setBusy(true);
    try {
      if (statusTarget.kind === "bank")
        await banksApi.setBankStatus(statusTarget.id, statusTarget.status);
      else await banksApi.setBranchStatus(statusTarget.id, statusTarget.status);
      success("Status updated.");
      setStatusTarget(null);
      await Promise.all([banks.reload(), branches.reload()]);
    } catch (cause) {
      failure(toClientError(cause).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Banks and branches</h1>
          <p className="page-sub">
            Add banks and branches, and control whether they are available for
            new accounts.
          </p>
        </div>
      </div>

      <div className="split-even">
        <section className="section" style={{ marginTop: 0 }}>
          <div className="section-head">
            <h2 className="section-title">Banks</h2>
          </div>
          {banks.loading ? (
            <span className="skeleton" style={{ width: "100%" }} />
          ) : null}
          {banks.data?.length ? (
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Bank</th>
                  <th scope="col">Status</th>
                  <th scope="col">
                    <span className="visually-hidden">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {banks.data.map((bank: BankView) => (
                  <tr key={bank.id}>
                    <td>
                      {bank.name}
                      <span className="row-sub">{bank.code}</span>
                    </td>
                    <td>{bank.status}</td>
                    <td className="num">
                      <button
                        type="button"
                        className="btn btn-quiet btn-sm"
                        onClick={() => setBankId(bank.id)}
                      >
                        Branches
                      </button>
                      <button
                        type="button"
                        className="btn btn-quiet btn-sm"
                        onClick={() =>
                          setStatusTarget({
                            kind: "bank",
                            id: bank.id,
                            status:
                              bank.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
                          })
                        }
                      >
                        {bank.status === "ACTIVE" ? "Deactivate" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
          <div className="section">
            <div className="section-head">
              <h2 className="section-title">Add a bank</h2>
            </div>
            <FormProvider {...bankForm}>
              <form onSubmit={bankForm.handleSubmit(createBank)} noValidate>
                <div className="form-grid">
                  <Field<CreateBankValues>
                    name="name"
                    label="Name"
                    className="span-2"
                    required
                  />
                  <Field<CreateBankValues>
                    name="code"
                    label="Code"
                    required
                    placeholder="SBIN"
                  />
                  <Field<CreateBankValues>
                    name="identifier"
                    label="Identifier"
                    required
                  />
                </div>
                <div className="form-actions">
                  <button type="submit" className="btn btn-primary">
                    Create bank
                  </button>
                </div>
              </form>
            </FormProvider>
          </div>
        </section>

        <section className="section" style={{ marginTop: 0 }}>
          <div className="section-head">
            <h2 className="section-title">Branches</h2>
          </div>
          <div className="field">
            <label htmlFor="bank-filter">Bank</label>
            <select
              id="bank-filter"
              value={bankId}
              onChange={(event) => setBankId(event.target.value)}
            >
              <option value="">Select a bank</option>
              {banks.data?.map((bank) => (
                <option key={bank.id} value={bank.id}>
                  {bank.name}
                </option>
              ))}
            </select>
          </div>
          {bankId && branches.data?.length ? (
            <table className="data-table" style={{ marginTop: "16px" }}>
              <thead>
                <tr>
                  <th scope="col">Branch</th>
                  <th scope="col">IFSC</th>
                  <th scope="col">Status</th>
                  <th scope="col">
                    <span className="visually-hidden">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {branches.data.map((branch) => (
                  <tr key={branch.id}>
                    <td>
                      {branch.name}
                      <span className="row-sub">{branch.address.city}</span>
                    </td>
                    <td>{branch.ifscCode}</td>
                    <td>{branch.status}</td>
                    <td className="num">
                      <button
                        type="button"
                        className="btn btn-quiet btn-sm"
                        onClick={() =>
                          setStatusTarget({
                            kind: "branch",
                            id: branch.id,
                            status:
                              branch.status === "ACTIVE"
                                ? "INACTIVE"
                                : "ACTIVE",
                          })
                        }
                      >
                        {branch.status === "ACTIVE" ? "Deactivate" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
          <div className="section">
            <div className="section-head">
              <h2 className="section-title">Add a branch</h2>
            </div>
            <FormProvider {...branchForm}>
              <form onSubmit={branchForm.handleSubmit(createBranch)} noValidate>
                <div className="form-grid">
                  <div className="field span-2">
                    <label htmlFor="branch-bank">Bank</label>
                    <select
                      id="branch-bank"
                      value={branchBankId}
                      onChange={(event) =>
                        branchForm.setValue("bankId", event.target.value, {
                          shouldValidate: true,
                        })
                      }
                    >
                      <option value="">Select a bank</option>
                      {banks.data?.map((bank) => (
                        <option key={bank.id} value={bank.id}>
                          {bank.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Field<CreateBranchValues>
                    name="name"
                    label="Branch name"
                    required
                  />
                  <Field<CreateBranchValues>
                    name="code"
                    label="Branch code"
                    required
                  />
                  <Field<CreateBranchValues>
                    name="ifscCode"
                    label="IFSC"
                    required
                  />
                  <Field<CreateBranchValues>
                    name="address.addressLine1"
                    label="Address line 1"
                    className="span-2"
                    required
                  />
                  <Field<CreateBranchValues>
                    name="address.city"
                    label="City"
                    required
                  />
                  <Field<CreateBranchValues>
                    name="address.state"
                    label="State"
                    required
                  />
                  <Field<CreateBranchValues>
                    name="address.postalCode"
                    label="Postal code"
                    required
                  />
                  <Field<CreateBranchValues>
                    name="address.country"
                    label="Country"
                  />
                </div>
                <div className="form-actions">
                  <button type="submit" className="btn btn-primary">
                    Create branch
                  </button>
                </div>
              </form>
            </FormProvider>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={!!statusTarget}
        title={
          statusTarget?.status === "ACTIVE"
            ? "Activate this record?"
            : "Deactivate this record?"
        }
        description="Deactivated banks and branches are not offered when customers open accounts."
        confirmLabel={
          statusTarget?.status === "ACTIVE" ? "Activate" : "Deactivate"
        }
        tone={statusTarget?.status === "ACTIVE" ? "primary" : "danger"}
        busy={busy}
        onConfirm={() => void changeStatus()}
        onCancel={() => setStatusTarget(null)}
      />
    </>
  );
}
