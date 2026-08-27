import React, { useState } from 'react';
import { useLocation } from 'wouter';
import { useCreateCustomer } from '@workspace/api-client-react';
import { TouchInput } from '@/components/TouchInput';
import { TouchTextarea } from '@/components/TouchTextarea';

export default function NewCustomer() {
  const [, setLocation] = useLocation();
  const createCustomer = useCreateCustomer();

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    address: '',
    city: 'Toronto',
    province: 'ON',
    postalCode: '',
    type: 'Regular',
    memo: ''
  });

  const [validationError, setValidationError] = useState('');
  const [saveError,       setSaveError]       = useState('');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    // Clear errors as the user corrects fields
    if (validationError) setValidationError('');
    if (saveError)       setSaveError('');
  };

  const handleSave = () => {
    setValidationError('');
    setSaveError('');

    if (!formData.firstName || !formData.phone) {
      setValidationError('First Name and Phone are required.');
      return;
    }

    createCustomer.mutate({ data: formData }, {
      onSuccess: (newCustomer) => {
        setLocation(`/pos?customerId=${newCustomer.id}`);
      },
      onError: (err) => {
        console.error(err);
        setSaveError('Could not create the customer. Please check your connection and try again.');
      }
    });
  };

  const inputClass = "w-full rounded-xl border border-bff-border px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-bff-accent shadow-sm bg-bff-surface-2 hover:bg-white transition-colors focus:bg-white";
  const labelClass = "block text-sm font-semibold text-bff-muted mb-1.5";

  return (
    <div className="p-8 max-w-4xl mx-auto w-full">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-bff-text">New Customer</h1>
          <p className="text-bff-muted font-medium mt-1">Create a new customer profile</p>
        </div>
        <div className="text-4xl opacity-80">👤</div>
      </div>

      <div className="card p-5 sm:p-8 shadow-sm border border-bff-border">

        {/* Validation error banner */}
        {validationError && (
          <div
            role="alert"
            className="mb-5 rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 text-sm font-semibold text-amber-800 flex items-center gap-2"
          >
            <span className="shrink-0">⚠️</span>
            {validationError}
          </div>
        )}

        {/* Save error banner */}
        {saveError && (
          <div
            role="alert"
            className="mb-5 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-semibold text-red-700 flex items-center gap-2"
          >
            <span className="shrink-0">✕</span>
            <span className="flex-1">{saveError}</span>
            <button
              onClick={() => setSaveError('')}
              className="ml-auto text-red-400 hover:text-red-600 font-bold shrink-0"
              aria-label="Dismiss error"
            >
              ×
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
          
          <div>
            <label className={labelClass}>First Name *</label>
            <TouchInput type="text" name="firstName" value={formData.firstName} onChange={handleChange} className={`${inputClass}${!formData.firstName && validationError ? ' border-amber-400 focus:ring-amber-400' : ''}`} placeholder="Jane" label="First Name" />
          </div>
          
          <div>
            <label className={labelClass}>Last Name</label>
            <TouchInput type="text" name="lastName" value={formData.lastName} onChange={handleChange} className={inputClass} placeholder="Doe" label="Last Name" />
          </div>

          <div>
            <label className={labelClass}>Phone No *</label>
            <TouchInput type="tel" name="phone" value={formData.phone} onChange={handleChange} className={`${inputClass}${!formData.phone && validationError ? ' border-amber-400 focus:ring-amber-400' : ''}`} placeholder="(555) 123-4567" label="Phone No" />
          </div>

          <div>
            <label className={labelClass}>Email Address</label>
            <TouchInput type="text" name="email" value={formData.email} onChange={handleChange} className={inputClass} placeholder="jane@example.com" label="Email" />
          </div>

          <div className="col-span-1 md:col-span-2 pt-4 border-t border-bff-border mt-2">
            <label className={labelClass}>Street Address</label>
            <TouchInput type="text" name="address" value={formData.address} onChange={handleChange} className={inputClass} placeholder="123 Main St" label="Street Address" />
          </div>
          
          <div className="col-span-1 md:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div>
              <label className={labelClass}>City</label>
              <TouchInput type="text" name="city" value={formData.city} onChange={handleChange} className={inputClass} label="City" />
            </div>
            <div>
              <label className={labelClass}>Province / State</label>
              <TouchInput type="text" name="province" value={formData.province} onChange={handleChange} className={inputClass} label="Province" />
            </div>
            <div>
              <label className={labelClass}>Postal / Zip Code</label>
              <TouchInput type="text" name="postalCode" value={formData.postalCode} onChange={handleChange} className={inputClass} label="Postal Code" />
            </div>
          </div>

          <div className="col-span-1 md:col-span-2 pt-4 border-t border-bff-border mt-2 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className={labelClass}>Customer Type</label>
              <select name="type" value={formData.type} onChange={handleChange} className={inputClass}>
                <option>Regular</option>
                <option>Membership</option>
                <option>Instant Charge with CC</option>
                <option>Monthly Charge with CC</option>
                <option>Monthly Charge by Check</option>
                <option>Group Account</option>
                <option>Hotel Guest</option>
                <option>Benefit</option>
                <option>Wholesale</option>
                <option>Disabled</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Customer Ranking</label>
              <select name="ranking" className={inputClass} disabled>
                <option>None</option>
                <option>VIP</option>
              </select>
            </div>
          </div>

          <div className="col-span-1 md:col-span-2">
            <label className={labelClass}>Internal Memo</label>
            <TouchTextarea name="memo" value={formData.memo} onChange={handleChange} rows={3} className={`${inputClass} resize-none`} placeholder="Add any notes here..." label="Internal Memo" />
          </div>

        </div>

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 mt-10 pt-6 border-t border-bff-border">
          <button onClick={() => setLocation('/pos')} className="btn-secondary px-8 border border-bff-border">Cancel</button>
          <button
            onClick={handleSave}
            disabled={createCustomer.isPending}
            className="btn-primary px-10 text-lg disabled:opacity-50"
          >
            {createCustomer.isPending ? 'Saving...' : 'Save Customer'}
          </button>
        </div>
      </div>
    </div>
  );
}
