import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import toast from "react-hot-toast";
import { BoltIcon } from "@heroicons/react/24/outline";

const TRADE_TYPES = [
  { value: "hvac", label: "HVAC" },
  { value: "electrical", label: "Electrical" },
  { value: "plumbing", label: "Plumbing" },
  { value: "general", label: "General Contractor" },
];

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    email: "",
    password: "",
    full_name: "",
    company_name: "",
    trade_type: "hvac",
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({});
    setLoading(true);
    try {
      await register(form);
      toast.success("Account created! Welcome to BidWise.");
      navigate("/dashboard");
    } catch (err) {
      if (err.response?.status === 422) {
        const detail = err.response.data?.detail;
        if (Array.isArray(detail)) {
          const fieldErrors = {};
          detail.forEach((d) => {
            const field = d.loc?.[d.loc.length - 1];
            if (field) fieldErrors[field] = d.msg;
          });
          setErrors(fieldErrors);
        }
      } else {
        setErrors({ general: err.response?.data?.detail || "Registration failed." });
      }
    } finally {
      setLoading(false);
    }
  };

  const field = (name, label, type = "text", placeholder = "") => (
    <div>
      <label className="label">{label}</label>
      <input
        type={type}
        className={`input ${errors[name] ? "border-red-400" : ""}`}
        placeholder={placeholder}
        value={form[name]}
        onChange={(e) => setForm({ ...form, [name]: e.target.value })}
      />
      {errors[name] && <p className="text-xs text-red-600 mt-1">{errors[name]}</p>}
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2">
            <BoltIcon className="h-8 w-8 text-accent" />
            <span className="text-2xl font-bold text-primary">BidWise</span>
          </Link>
          <p className="text-gray-500 mt-2">Create your free account</p>
          <p className="text-xs text-gray-400 mt-1">3 free projects · no credit card</p>
        </div>

        <div className="card">
          <form onSubmit={handleSubmit} className="space-y-4">
            {errors.general && (
              <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">
                {errors.general}
              </div>
            )}

            {field("full_name", "Full Name", "text", "Jane Smith")}
            {field("company_name", "Company Name", "text", "Acme HVAC LLC")}
            {field("email", "Email Address", "email", "jane@acmehvac.com")}
            {field("password", "Password", "password", "Min. 8 chars, one letter + digit")}

            <div>
              <label className="label">Trade Type</label>
              <select
                className="input"
                value={form.trade_type}
                onChange={(e) => setForm({ ...form, trade_type: e.target.value })}
              >
                {TRADE_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="btn-primary w-full justify-center py-2.5"
              disabled={loading}
            >
              {loading ? "Creating account…" : "Create Free Account"}
            </button>
          </form>

          <p className="text-center text-sm text-gray-500 mt-6">
            Already have an account?{" "}
            <Link to="/login" className="text-accent font-medium hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
