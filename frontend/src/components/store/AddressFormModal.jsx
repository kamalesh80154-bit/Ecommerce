import { useEffect, useState } from "react";
import { Modal } from "../common/UI";

const EMPTY_FORM = {
  label: "Home",
  recipientName: "",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "IN",
  isDefault: false,
};

export function AddressFormModal({ open, onClose, initial, onSubmit, loading }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (initial) {
      setForm({
        label: initial.label || "Home",
        recipientName: initial.recipientName || "",
        phone: initial.phone || "",
        line1: initial.line1 || "",
        line2: initial.line2 || "",
        city: initial.city || "",
        state: initial.state || "",
        postalCode: initial.postalCode || "",
        country: initial.country || "IN",
        isDefault: Boolean(initial.isDefault),
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [open, initial]);

  const validate = () => {
    const e = {};
    if (!form.label.trim()) e.label = "Label is required";
    if (form.recipientName.trim().length < 2) e.recipientName = "Recipient name is required";
    if (!/^[+0-9\s-]{7,20}$/.test(form.phone.trim())) e.phone = "Enter a valid phone number";
    if (form.line1.trim().length < 3) e.line1 = "Address line 1 is required";
    if (form.city.trim().length < 2) e.city = "City is required";
    if (form.state.trim().length < 2) e.state = "State is required";
    if (!/^\d{6}$/.test(form.postalCode.trim())) e.postalCode = "Indian PIN code must be 6 digits";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    await onSubmit({
      ...form,
      label: form.label.trim(),
      recipientName: form.recipientName.trim(),
      phone: form.phone.trim(),
      line1: form.line1.trim(),
      line2: form.line2.trim() || null,
      city: form.city.trim(),
      state: form.state.trim(),
      postalCode: form.postalCode.trim(),
      country: form.country.trim().toUpperCase(),
    });
  };

  return (
    <Modal open={open} onClose={onClose} title={initial ? "Edit Delivery Address" : "Add Delivery Address"}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="row g-3">
          <div className="col-sm-6">
            <label className="form-label small fw-semibold">Label *</label>
            <input
              name="label"
              className={`form-control ${errors.label ? "is-invalid" : ""}`}
              value={form.label}
              onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
              placeholder="Home, Office..."
            />
            {errors.label && <div className="invalid-feedback">{errors.label}</div>}
          </div>
          <div className="col-sm-6">
            <label className="form-label small fw-semibold">Phone *</label>
            <input
              name="phone"
              className={`form-control ${errors.phone ? "is-invalid" : ""}`}
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              placeholder="+91 9876543210"
            />
            {errors.phone && <div className="invalid-feedback">{errors.phone}</div>}
          </div>
          <div className="col-12">
            <label className="form-label small fw-semibold">Recipient Name *</label>
            <input
              name="recipientName"
              className={`form-control ${errors.recipientName ? "is-invalid" : ""}`}
              value={form.recipientName}
              onChange={(e) => setForm((f) => ({ ...f, recipientName: e.target.value }))}
            />
            {errors.recipientName && <div className="invalid-feedback">{errors.recipientName}</div>}
          </div>
          <div className="col-12">
            <label className="form-label small fw-semibold">Address Line 1 *</label>
            <input
              name="line1"
              className={`form-control ${errors.line1 ? "is-invalid" : ""}`}
              value={form.line1}
              onChange={(e) => setForm((f) => ({ ...f, line1: e.target.value }))}
              placeholder="House no., street, locality"
            />
            {errors.line1 && <div className="invalid-feedback">{errors.line1}</div>}
          </div>
          <div className="col-12">
            <label className="form-label small fw-semibold">Address Line 2 (Optional)</label>
            <input
              name="line2"
              className="form-control"
              value={form.line2}
              onChange={(e) => setForm((f) => ({ ...f, line2: e.target.value }))}
              placeholder="Apartment, landmark"
            />
          </div>
          <div className="col-sm-4">
            <label className="form-label small fw-semibold">City *</label>
            <input
              name="city"
              className={`form-control ${errors.city ? "is-invalid" : ""}`}
              value={form.city}
              onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
            />
            {errors.city && <div className="invalid-feedback">{errors.city}</div>}
          </div>
          <div className="col-sm-4">
            <label className="form-label small fw-semibold">State *</label>
            <input
              name="state"
              className={`form-control ${errors.state ? "is-invalid" : ""}`}
              value={form.state}
              onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
            />
            {errors.state && <div className="invalid-feedback">{errors.state}</div>}
          </div>
          <div className="col-sm-4">
            <label className="form-label small fw-semibold">PIN Code *</label>
            <input
              name="postalCode"
              maxLength={6}
              className={`form-control ${errors.postalCode ? "is-invalid" : ""}`}
              value={form.postalCode}
              onChange={(e) => setForm((f) => ({ ...f, postalCode: e.target.value.replace(/\D/g, "") }))}
              placeholder="560038"
            />
            {errors.postalCode && <div className="invalid-feedback">{errors.postalCode}</div>}
          </div>
          <div className="col-12">
            <div className="form-check">
              <input
                id="addrDefaultCheck"
                type="checkbox"
                className="form-check-input"
                checked={form.isDefault}
                onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))}
              />
              <label htmlFor="addrDefaultCheck" className="form-check-label small">
                Set as default delivery address
              </label>
            </div>
          </div>
        </div>
        <div className="d-flex justify-content-end gap-2 border-top mt-4 pt-3">
          <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button type="submit" className="btn btn-ss-navy btn-sm" disabled={loading}>
            {loading ? "Saving..." : "Save address"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
