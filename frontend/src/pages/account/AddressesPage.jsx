import { useEffect, useState } from "react";
import { Edit3, MapPin, Plus, Star, Trash2 } from "lucide-react";
import { AddressFormModal } from "../../components/store/AddressFormModal";
import { ConfirmDialog, EmptyState, PageLoader } from "../../components/common/UI";
import { useToast } from "../../context/ToastContext";
import { customerApi } from "../../services/api";
import { getErrorMessage } from "../../services/apiClient";

export function AddressesPage() {
  const toast = useToast();
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState(null);

  const load = async () => {
    try {
      const res = await customerApi.listAddresses();
      setAddresses(res.data);
    } catch (err) {
      toast.error("Failed to load addresses", getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <PageLoader />;

  return (
    <div className="d-flex flex-column gap-3 ss-fade-in">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div>
          <h1 className="h4 fw-extrabold font-display mb-0">Saved Addresses</h1>
          <div className="small text-secondary">Manage delivery addresses for faster checkout.</div>
        </div>
        <button
          type="button"
          className="btn btn-ss-navy btn-sm d-inline-flex align-items-center gap-1"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
        >
          <Plus size={14} /> Add address
        </button>
      </div>

      {addresses.length === 0 ? (
        <EmptyState
          icon={<MapPin size={30} />}
          title="No saved addresses"
          description="Add a delivery address so it's ready during checkout."
          action={
            <button type="button" className="btn btn-ss-navy btn-sm" onClick={() => setModalOpen(true)}>
              Add First Address
            </button>
          }
        />
      ) : (
        <div className="row g-3">
          {addresses.map((addr) => (
            <div className="col-md-6" key={addr.id}>
              <section className="ss-card p-3 h-100 d-flex flex-column">
                <div className="d-flex align-items-center gap-2 mb-2">
                  <span className="small fw-bold text-uppercase">{addr.label}</span>
                  {addr.isDefault && (
                    <span className="badge rounded-pill ss-badge-success d-inline-flex align-items-center gap-1">
                      <Star size={10} fill="currentColor" /> Default
                    </span>
                  )}
                </div>
                <div className="small text-secondary flex-grow-1">
                  <div className="fw-bold text-dark">{addr.recipientName}</div>
                  <div>{addr.line1}{addr.line2 ? `, ${addr.line2}` : ""}</div>
                  <div>{addr.city}, {addr.state} — {addr.postalCode}</div>
                  <div className="mt-1">{addr.phone}</div>
                </div>
                <div className="border-top mt-3 pt-2 d-flex flex-wrap gap-2">
                  {!addr.isDefault && (
                    <button
                      type="button"
                      className="btn btn-outline-primary btn-sm"
                      onClick={async () => {
                        try {
                          await customerApi.setDefaultAddress(addr.id);
                          toast.success("Default updated");
                          await load();
                        } catch (err) {
                          toast.error("Error", getErrorMessage(err));
                        }
                      }}
                    >
                      Set default
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-light btn-sm d-inline-flex align-items-center gap-1"
                    onClick={() => {
                      setEditing(addr);
                      setModalOpen(true);
                    }}
                  >
                    <Edit3 size={12} /> Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-light btn-sm text-danger ms-auto d-inline-flex align-items-center gap-1"
                    onClick={() => setDeleteId(addr.id)}
                  >
                    <Trash2 size={12} /> Delete
                  </button>
                </div>
              </section>
            </div>
          ))}
        </div>
      )}

      <AddressFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        initial={editing}
        loading={saving}
        onSubmit={async (values) => {
          setSaving(true);
          try {
            if (editing) {
              await customerApi.updateAddress(editing.id, values);
              toast.success("Address updated");
            } else {
              await customerApi.createAddress(values);
              toast.success("Address saved");
            }
            setModalOpen(false);
            setEditing(null);
            await load();
          } catch (err) {
            toast.error("Save failed", getErrorMessage(err));
          } finally {
            setSaving(false);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={async () => {
          try {
            await customerApi.deleteAddress(deleteId);
            toast.info("Address deleted");
            setDeleteId(null);
            await load();
          } catch (err) {
            toast.error("Delete failed", getErrorMessage(err));
          }
        }}
        title="Delete address?"
        description="Past orders retain their delivery snapshot."
        confirmLabel="Delete Address"
      />
    </div>
  );
}
