// components/auth/Home/SummaryCard.js
export default function SummaryCard({ label, value, icon }) {
  return (
    <div className="flex items-center justify-between bg-white p-4 rounded-xl shadow-md w-full max-w-xs">
      <div>
        <h2 className="text-sm text-gray-500">{label}</h2>
        <p className="text-xl font-semibold text-black">{value}</p>
      </div>
      <div className="text-primary">{icon}</div>
    </div>
  );
}
