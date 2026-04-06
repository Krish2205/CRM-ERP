import { useEffect, useState } from "react";
import axios from "axios";
import {
  Plus,
  X,
  Pencil,
  Trash,
  Calendar,
  User,
  Tag,
  DollarSign,
  FileText,
  Megaphone,
} from "lucide-react";

export default function Campaigns() {
  const [campaigns, setCampaigns] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [isEditing, setIsEditing] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    campaignOwner: "",
    type: "",
    status: "Planned",
    startDate: "",
    endDate: "",
    budgetedCost: "",
    actualCost: "",
    expectedRevenue: "",
    description: "",
  });

  useEffect(() => {
    fetchCampaigns();
  }, []);

  const fetchCampaigns = async () => {
    const res = await axios.get("http://localhost:8000/api/campaigns");
    setCampaigns(res.data);
  };

  const openModal = (campaign = null) => {
    if (campaign) {
      setSelectedCampaign(campaign);
      setFormData({ ...campaign });
      setIsEditing(false);
    } else {
      setSelectedCampaign(null);
      setFormData({
        name: "",
        campaignOwner: "",
        type: "",
        status: "Planned",
        startDate: "",
        endDate: "",
        budgetedCost: "",
        actualCost: "",
        expectedRevenue: "",
        description: "",
      });
      setIsEditing(true);
    }
    setModalOpen(true);
  };

  const updateField = (name, value) => {
    setFormData((p) => ({ ...p, [name]: value }));
  };

  const saveCampaign = async () => {
    const payload = {
      ...formData,
      budgetedCost: Number(formData.budgetedCost || 0),
      actualCost: Number(formData.actualCost || 0),
      expectedRevenue: Number(formData.expectedRevenue || 0),
    };

    if (selectedCampaign) {
      await axios.put(
        `http://localhost:8000/api/campaigns/${selectedCampaign.id}`,
        payload
      );
    } else {
      await axios.post("http://localhost:8000/api/campaigns", payload);
    }

    fetchCampaigns();
    setModalOpen(false);
  };

  const deleteCampaign = async () => {
    if (!confirm("Delete this campaign?")) return;
    await axios.delete(
      `http://localhost:8000/api/campaigns/${selectedCampaign.id}`
    );
    fetchCampaigns();
    setModalOpen(false);
  };

  /* ================= STATUS STYLES ================= */

  const statusTheme = {
    Planned: {
      bg: "from-yellow-50 to-yellow-100",
      badge: "bg-yellow-200 text-yellow-900",
    },
    Active: {
      bg: "from-green-50 to-green-100",
      badge: "bg-green-600 text-white",
    },
    Paused: {
      bg: "from-orange-50 to-orange-100",
      badge: "bg-orange-300 text-orange-900",
    },
    Completed: {
      bg: "from-blue-50 to-blue-100",
      badge: "bg-blue-600 text-white",
    },
  };

  const Tile = ({ icon: Icon, label, name, type = "text" }) => (
    <div className="bg-white p-4 rounded-xl border shadow-sm">
      <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 mb-2 uppercase tracking-wide">
        <Icon size={14} /> {label}
      </div>
      <input
        type={type}
        defaultValue={formData[name]}
        disabled={!isEditing}
        onBlur={(e) => updateField(name, e.target.value)}
        className={`w-full text-sm p-2 rounded outline-none transition
          ${
            isEditing
              ? "border focus:ring-2 focus:ring-blue-400"
              : "border-transparent bg-transparent text-gray-800"
          }`}
      />
    </div>
  );

  return (
    <div className="p-6">
      {/* HEADER */}
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-800">
          Campaign Management
        </h1>
        <button
          onClick={() => openModal()}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded shadow hover:shadow-md transition"
        >
          <Plus size={18} /> New Campaign
        </button>
      </div>

      {/* LIST */}
      <div className="grid md:grid-cols-3 gap-6">
        {campaigns.map((c) => (
          <div
            key={c.id}
            onClick={() => openModal(c)}
            className="bg-white p-5 rounded-xl border shadow-sm hover:shadow-lg transition cursor-pointer"
          >
            <span
              className={`inline-block mb-2 px-3 py-1 rounded-full text-xs font-semibold ${statusTheme[c.status].badge}`}
            >
              {c.status}
            </span>
            <h3 className="text-lg font-semibold text-gray-800">{c.name}</h3>
            <p className="text-sm text-gray-500 mt-1">
              Owner: {c.campaignOwner}
            </p>
          </div>
        ))}
      </div>

      {/* MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-gray-50 w-full max-w-5xl rounded-2xl overflow-hidden">

            {/* HEADER */}
            <div
              className={`p-6 bg-gradient-to-r ${
                statusTheme[formData.status].bg
              } border-b`}
            >
              <div className="flex justify-between items-start">
                <div>
                  <h2 className="text-2xl font-bold text-gray-800">
                    {formData.name || "New Campaign"}
                  </h2>
                  <p className="text-sm text-gray-600 mt-1">
                    {formData.type || "Campaign Details"}
                  </p>

                  <span
                    className={`inline-block mt-3 px-4 py-1.5 rounded-full text-sm font-semibold ${statusTheme[formData.status].badge}`}
                  >
                    {formData.status}
                  </span>
                </div>

                <div className="flex gap-3">
                  {!isEditing && (
                    <button
                      onClick={() => setIsEditing(true)}
                      className="bg-white px-3 py-1.5 rounded flex items-center gap-2 shadow"
                    >
                      <Pencil size={16} /> Edit
                    </button>
                  )}
                  <button onClick={() => setModalOpen(false)}>
                    <X />
                  </button>
                </div>
              </div>
            </div>

            {/* BODY */}
            <div className="p-6 grid md:grid-cols-3 gap-6">
              <Tile icon={Megaphone} label="Campaign Name" name="name" />
              <Tile icon={User} label="Campaign Owner" name="campaignOwner" />

              {/* STATUS */}
              <div className="bg-white p-4 rounded-xl border shadow-sm">
                <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 mb-2 uppercase tracking-wide">
                  <Tag size={14} /> Status
                </div>
                <select
                  defaultValue={formData.status}
                  disabled={!isEditing}
                  onChange={(e) => updateField("status", e.target.value)}
                  className={`w-full text-sm p-2 rounded outline-none
                    ${
                      isEditing
                        ? "border focus:ring-2 focus:ring-blue-400"
                        : "border-transparent bg-transparent"
                    }`}
                >
                  <option>Planned</option>
                  <option>Active</option>
                  <option>Paused</option>
                  <option>Completed</option>
                </select>
              </div>

              <Tile icon={Calendar} label="Start Date" name="startDate" type="date" />
              <Tile icon={Calendar} label="End Date" name="endDate" type="date" />
              <Tile icon={DollarSign} label="Budgeted Cost" name="budgetedCost" type="number" />
              <Tile icon={DollarSign} label="Actual Cost" name="actualCost" type="number" />
              <Tile icon={DollarSign} label="Expected Revenue" name="expectedRevenue" type="number" />

              <div className="md:col-span-3 bg-white p-4 rounded-xl border shadow-sm">
                <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 mb-2 uppercase tracking-wide">
                  <FileText size={14} /> Description
                </div>
                <textarea
                  defaultValue={formData.description}
                  disabled={!isEditing}
                  onBlur={(e) => updateField("description", e.target.value)}
                  rows={3}
                  className={`w-full text-sm p-2 rounded outline-none
                    ${
                      isEditing
                        ? "border focus:ring-2 focus:ring-blue-400"
                        : "border-transparent bg-transparent"
                    }`}
                />
              </div>
            </div>

            {/* FOOTER */}
            <div className="flex justify-end gap-4 p-6 bg-white border-t">
              {selectedCampaign && (
                <button
                  onClick={deleteCampaign}
                  className="bg-red-600 text-white px-4 py-2 rounded"
                >
                  <Trash size={16} />
                </button>
              )}
              {isEditing && (
                <button
                  onClick={saveCampaign}
                  className="bg-blue-600 text-white px-6 py-2 rounded shadow"
                >
                  Save Changes
                </button>
              )}
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
