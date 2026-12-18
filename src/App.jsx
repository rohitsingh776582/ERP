import { useState, useEffect } from 'react';
import './App.css';
import { initialToolsData } from './data/toolsData';

const ITEMS_PER_PAGE = 10;
const TOOLS_STORAGE_KEY = 'admin_tools_data';
const SAVED_PARTS_STORAGE_KEY = 'admin_saved_parts';
const PURCHASE_INFO_STORAGE_KEY = 'admin_purchase_info';

const TOOL_TYPES = [
  'CARBIDE DRILL',
  'END MILL',
  'TAP',
  'BALL NOSE',
  'REAMER',
  'CHEMFER TOOL',
  'TAPPER BALL NOSE',
  'T SLOT CUTTER',
  'Sheet1',
  'INSERT',
];

function loadFromStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function getToolDrawings(tool) {
  if (Array.isArray(tool.drawings)) return tool.drawings;
  if (tool.drawing) return [tool.drawing];
  return [];
}

const TOOL_TYPE_PREFIX = {
  'CARBIDE DRILL': 'CD',
  'END MILL': 'EM',
  TAP: 'TA',
  'BALL NOSE': 'BN',
  REAMER: 'RE',
  'CHEMFER TOOL': 'CT',
  'TAPPER BALL NOSE': 'TB',
  'T SLOT CUTTER': 'TS',
  Sheet1: 'SH',
  INSERT: 'IN',
};

function getToolPrefix(toolType) {
  const key = (toolType || '').trim();
  if (TOOL_TYPE_PREFIX[key]) return TOOL_TYPE_PREFIX[key];
  const letters = key.replace(/[^A-Za-z]/g, '').toUpperCase();
  return letters.slice(0, 2) || 'TL';
}

function getToolCode(tool, fallbackIndex = 0) {
  if (tool.toolCode) return tool.toolCode;
  const prefix = getToolPrefix(tool.toolType);
  const num = String(fallbackIndex + 1).padStart(2, '0');
  return `${prefix}${num}`;
}

function createEmptyToolRow(rowId = 1) {
  return {
    rowId,
    toolType: 'CARBIDE DRILL',
    toolDia: '',
    fluteLength: '',
    shankDia: '',
    oal: '',
    quantity: '',
    drawings: [],
    drawingInput: '',
  };
}

function Pagination({ currentPage, totalItems, itemsPerPage, onPageChange }) {
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startItem = totalItems === 0 ? 0 : (safePage - 1) * itemsPerPage + 1;
  const endItem = Math.min(safePage * itemsPerPage, totalItems);

  if (totalItems === 0) return null;

  return (
    <div className="pagination">
      <span className="pagination-info">
        Showing {startItem}–{endItem} of {totalItems} entries
      </span>
      <div className="pagination-buttons">
        <button
          type="button"
          className="page-btn"
          disabled={safePage === 1}
          onClick={() => onPageChange(safePage - 1)}
        >
          Prev
        </button>
        {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
          <button
            key={page}
            type="button"
            className={`page-btn ${safePage === page ? 'active' : ''}`}
            onClick={() => onPageChange(page)}
          >
            {page}
          </button>
        ))}
        <button
          type="button"
          className="page-btn"
          disabled={safePage === totalPages}
          onClick={() => onPageChange(safePage + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}

function App() {
  const [activeMenu, setActiveMenu] = useState('tool-details');
  const [tools, setTools] = useState(() =>
    loadFromStorage(TOOLS_STORAGE_KEY, initialToolsData)
  );
  const [savedParts, setSavedParts] = useState(() =>
    loadFromStorage(SAVED_PARTS_STORAGE_KEY, [])
  );
  const [toolSearch, setToolSearch] = useState('');
  const [partSearch, setPartSearch] = useState('');
  const [toolPage, setToolPage] = useState(1);
  const [editingToolId, setEditingToolId] = useState(null);
  const [editToolData, setEditToolData] = useState(null);
  const [drawingDialog, setDrawingDialog] = useState(null);
  const [selectedConsumptionDrawing, setSelectedConsumptionDrawing] = useState('ALL');
  const [hoveredChartPoint, setHoveredChartPoint] = useState(null);
  const [purchaseInfo, setPurchaseInfo] = useState(() =>
    loadFromStorage(PURCHASE_INFO_STORAGE_KEY, {
      vendor: '',
      invoice: '',
      date: '',
      purchaseOrder: '',
      value: '',
    })
  );

  useEffect(() => {
    localStorage.setItem(PURCHASE_INFO_STORAGE_KEY, JSON.stringify(purchaseInfo));
  }, [purchaseInfo]);

  useEffect(() => {
    localStorage.setItem(TOOLS_STORAGE_KEY, JSON.stringify(tools));
  }, [tools]);

  useEffect(() => {
    localStorage.setItem(SAVED_PARTS_STORAGE_KEY, JSON.stringify(savedParts));
  }, [savedParts]);

  const [toolRows, setToolRows] = useState(() => [createEmptyToolRow(1)]);
function isSameTool(a, b) {
  return (
    (a.toolType || '').trim().toLowerCase() === (b.toolType || '').trim().toLowerCase() &&
    (a.toolDia || '').trim() === (b.toolDia || '').trim() &&
    (a.fluteLength || '').trim() === (b.fluteLength || '').trim() &&
    (a.shankDia || '').trim() === (b.shankDia || '').trim() &&
    (a.oal || '').trim() === (b.oal || '').trim()
  );
}

  const [editDrawingInput, setEditDrawingInput] = useState('');
  const [duplicateError, setDuplicateError] = useState('');
  const [addedMessage, setAddedMessage] = useState('');

  const handleRowFieldChange = (rowId, field, value) => {
    setToolRows((prev) =>
      prev.map((row) => (row.rowId === rowId ? { ...row, [field]: value } : row))
    );
  };

  const handleAddDrawingToRow = (rowId) => {
    setToolRows((prev) =>
      prev.map((row) => {
        if (row.rowId !== rowId) return row;
        const trimmed = (row.drawingInput || '').trim();
        if (!trimmed) return row;
        return {
          ...row,
          drawings: row.drawings.includes(trimmed)
            ? row.drawings
            : [...row.drawings, trimmed],
          drawingInput: '',
        };
      })
    );
  };

  const handleRemoveDrawingFromRow = (rowId, drawingToRemove) => {
    setToolRows((prev) =>
      prev.map((row) =>
        row.rowId === rowId
          ? { ...row, drawings: row.drawings.filter((d) => d !== drawingToRemove) }
          : row
      )
    );
  };

  const handleAddToolRow = () => {
    setToolRows((prev) => [...prev, createEmptyToolRow(Date.now() + prev.length)]);
  };

  const handleRemoveToolRow = (rowId) => {
    setToolRows((prev) =>
      prev.length > 1 ? prev.filter((row) => row.rowId !== rowId) : prev
    );
  };

  const handleAddTool = (e) => {
    e.preventDefault();
    const validRows = toolRows.filter((row) => row.toolType && row.toolDia.trim() !== '');
    if (validRows.length === 0) return;

    const hasExistingDuplicate = validRows.some((row) =>
      tools.some((item) => isSameTool(item, row))
    );
    const hasInternalDuplicate = validRows.some((row, idx) =>
      validRows.some((other, otherIdx) => idx !== otherIdx && isSameTool(row, other))
    );

    if (hasExistingDuplicate || hasInternalDuplicate) {
      setDuplicateError('Already exists! This tool is already in the list.');
      return;
    }

    setDuplicateError('');

    const baseTime = Date.now();
    setTools((prev) => {
      const prefixCounts = {};
      prev.forEach((item) => {
        const p = getToolPrefix(item.toolType);
        prefixCounts[p] = (prefixCounts[p] || 0) + 1;
      });

      const nextEntries = validRows.map((row, idx) => {
        const prefix = getToolPrefix(row.toolType);
        prefixCounts[prefix] = (prefixCounts[prefix] || 0) + 1;
        const toolCode = `${prefix}${String(prefixCounts[prefix]).padStart(2, '0')}`;

        const pendingDrawing = (row.drawingInput || '').trim();
        const finalDrawings =
          pendingDrawing && !row.drawings.includes(pendingDrawing)
            ? [...row.drawings, pendingDrawing]
            : row.drawings;
        const initialStock = row.quantity !== '' ? row.quantity : '1';
        return {
          id: baseTime + idx,
          srNo: String(prev.length + idx + 1),
          toolCode,
          vendor: purchaseInfo.vendor.trim(),
          invoice: purchaseInfo.invoice.trim(),
          date: purchaseInfo.date,
          purchaseOrder: purchaseInfo.purchaseOrder.trim(),
          value: (purchaseInfo.value || '').trim(),
          toolType: row.toolType,
          toolDia: row.toolDia.trim(),
          fluteLength: row.fluteLength.trim(),
          shankDia: row.shankDia.trim(),
          oal: row.oal.trim(),
          drawings: finalDrawings,
          quantity: initialStock,
          stock: initialStock,
        };
      });
      return [...prev, ...nextEntries];
    });

    setPurchaseInfo({
      vendor: '',
      invoice: '',
      date: '',
      purchaseOrder: '',
      value: '',
    });
    setToolRows([createEmptyToolRow(Date.now())]);
    setAddedMessage(
      `${validRows.length} tool${validRows.length > 1 ? 's' : ''} added successfully! Check Tool Entries on the left.`
    );
    setTimeout(() => setAddedMessage(''), 3000);
  };

  const handleSaveTool = (tool) => {
    setTools((prev) => prev.map((item) => (item.id === tool.id ? tool : item)));

    const formattedLabel = `${tool.toolType.toLowerCase()} ${tool.toolDia} * ${tool.fluteLength} * ${tool.shankDia} * ${tool.oal}`;
    const toolDrawings = getToolDrawings(tool);
    setSavedParts((prev) => {
      const exists = prev.some((item) => item.id === tool.id);
      if (exists) {
        return prev.map((item) =>
          item.id === tool.id
            ? { id: tool.id, label: formattedLabel, drawings: toolDrawings }
            : item
        );
      }
      return [...prev, { id: tool.id, label: formattedLabel, drawings: toolDrawings }];
    });
  };

  const handleStartEdit = (tool) => {
    setEditingToolId(tool.id);
    setEditToolData({ ...tool, drawings: getToolDrawings(tool) });
    setEditDrawingInput('');
  };

  const handleCancelEdit = () => {
    setEditingToolId(null);
    setEditToolData(null);
    setEditDrawingInput('');
  };

  const handleAddDrawingToEditTool = () => {
    const trimmed = editDrawingInput.trim();
    if (!trimmed || !editToolData) return;
    const current = editToolData.drawings || [];
    if (!current.includes(trimmed)) {
      setEditToolData({ ...editToolData, drawings: [...current, trimmed] });
    }
    setEditDrawingInput('');
  };

  const handleRemoveDrawingFromEditTool = (drawingToRemove) => {
    if (!editToolData) return;
    setEditToolData({
      ...editToolData,
      drawings: (editToolData.drawings || []).filter((d) => d !== drawingToRemove),
    });
  };

  const handleUpdateTool = () => {
    if (!editToolData || !editToolData.toolType || !editToolData.toolDia) return;

    const pendingDrawing = editDrawingInput.trim();
    const currentDrawings = editToolData.drawings || [];
    const finalDrawings =
      pendingDrawing && !currentDrawings.includes(pendingDrawing)
        ? [...currentDrawings, pendingDrawing]
        : currentDrawings;

    const syncedQty =
      editToolData.quantity !== undefined && editToolData.quantity !== ''
        ? editToolData.quantity
        : editToolData.stock || '1';
    const updatedTool = {
      ...editToolData,
      drawings: finalDrawings,
      quantity: syncedQty,
      stock: syncedQty,
    };

    setTools((prev) =>
      prev.map((item) => (item.id === updatedTool.id ? updatedTool : item))
    );

    const updatedLabel = `${updatedTool.toolType.toLowerCase()} ${updatedTool.toolDia} * ${updatedTool.fluteLength} * ${updatedTool.shankDia} * ${updatedTool.oal}`;
    setSavedParts((prev) =>
      prev.map((item) =>
        item.id === updatedTool.id
          ? { ...item, label: updatedLabel, drawings: finalDrawings }
          : item
      )
    );

    setEditingToolId(null);
    setEditToolData(null);
    setEditDrawingInput('');
  };

  const handleSetToolActive = (id, isActive) => {
    setTools((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isActive } : item))
    );
  };

  const filteredTools = tools.filter((item) => {
    const query = toolSearch.toLowerCase();
    return (
      item.srNo.toLowerCase().includes(query) ||
      getToolCode(item).toLowerCase().includes(query) ||
      item.toolType.toLowerCase().includes(query) ||
      item.toolDia.toLowerCase().includes(query) ||
      item.fluteLength.toLowerCase().includes(query) ||
      item.shankDia.toLowerCase().includes(query) ||
      item.oal.toLowerCase().includes(query) ||
      (item.vendor || '').toLowerCase().includes(query) ||
      (item.invoice || '').toLowerCase().includes(query) ||
      (item.date || '').toLowerCase().includes(query) ||
      (item.purchaseOrder || '').toLowerCase().includes(query) ||
      (item.value || '').toLowerCase().includes(query) ||
      getToolDrawings(item).some((d) => d.toLowerCase().includes(query))
    );
  });

  const filteredSavedParts = savedParts.filter((item) => {
    const query = partSearch.toLowerCase();
    const matchedTool = tools.find((t) => t.id === item.id);
    const drawings = matchedTool ? getToolDrawings(matchedTool) : item.drawings || [];
    return (
      item.label.toLowerCase().includes(query) ||
      drawings.some((d) => d.toLowerCase().includes(query))
    );
  });

  const toolTotalPages = Math.max(1, Math.ceil(filteredTools.length / ITEMS_PER_PAGE));
  const safeToolPage = Math.min(toolPage, toolTotalPages);
  const paginatedTools = filteredTools.slice(
    (safeToolPage - 1) * ITEMS_PER_PAGE,
    safeToolPage * ITEMS_PER_PAGE
  );

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: '📊' },
    { id: 'part-master', label: 'Part Master', icon: '📦' },
    { id: 'tool-details', label: 'Tool Details', icon: '🛠️' },
    { id: 'tool-entries', label: 'Tool Entries', icon: '📋' },
    { id: 'analytics', label: 'Analytics', icon: '📈' },
  ];

  const getHeaderInfo = () => {
    if (activeMenu === 'dashboard') {
      return { title: 'Dashboard', subtitle: 'Overview of tools & part master' };
    }
    if (activeMenu === 'tool-details') {
      return { title: 'Tool Details', subtitle: 'Add vendor, invoice & tool specifications' };
    }
    if (activeMenu === 'tool-entries') {
      return { title: 'Tool Entries', subtitle: 'View, update & delete added tools' };
    }
    if (activeMenu === 'analytics') {
      return { title: 'Analytics', subtitle: 'Purchase trends, stock & tool distribution' };
    }
    return { title: 'Part Master', subtitle: 'Manage parts and materials' };
  };

  const totalPurchaseValue = tools.reduce(
    (sum, t) => sum + (Number(String(t.value || '0').replace(/[^0-9.]/g, '')) || 0),
    0
  );

  const typeCounts = tools.reduce((acc, t) => {
    const key = t.toolType || 'OTHER';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
  const typeDistribution = Object.entries(typeCounts).sort((a, b) => b[1] - a[1]);

  const weeklyToolValues = TOOL_TYPES.map((type) => typeCounts[type] || 0);
  const maxWeeks = Math.max(4, ...weeklyToolValues);
  const weekTicks = [0, 1, 2, 3, 4].map((step) => Math.round((maxWeeks * step) / 4));
  const chartW = 720;
  const chartH = 250;
  const padL = 68;
  const padR = 26;
  const padT = 18;
  const padB = 54;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const chartPoints = TOOL_TYPES.map((type, i) => {
    const val = weeklyToolValues[i];
    return {
      x: padL + (i * plotW) / (TOOL_TYPES.length - 1),
      y: padT + plotH - (val / maxWeeks) * plotH,
      val,
      label: type,
    };
  });
  const buildSmoothPaths = (points) => {
    const line = points.reduce((acc, pt, idx, arr) => {
      if (idx === 0) return `M ${pt.x} ${pt.y}`;
      const prev = arr[idx - 1];
      const cx = (prev.x + pt.x) / 2;
      return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
    }, '');
    const area = `${line} L ${points[points.length - 1].x} ${padT + plotH} L ${points[0].x} ${padT + plotH} Z`;
    return { line, area };
  };

  const { line: linePath, area: areaPath } = buildSmoothPaths(chartPoints);

  const allDrawingsList = Array.from(
    new Set(tools.flatMap((t) => getToolDrawings(t)))
  );

  const drawingsByToolType = tools.reduce((acc, t) => {
    const key = t.toolType || 'OTHER';
    if (!acc[key]) acc[key] = [];
    getToolDrawings(t).forEach((d) => {
      if (!acc[key].includes(d)) acc[key].push(d);
    });
    return acc;
  }, {});

  const consumptionByType = tools
    .filter((t) =>
      selectedConsumptionDrawing === 'ALL'
        ? true
        : getToolDrawings(t).includes(selectedConsumptionDrawing)
    )
    .reduce((acc, t) => {
      const key = t.toolType || 'OTHER';
      const val = Number(String(t.consumption || '0').replace(/[^0-9.]/g, '')) || 0;
      acc[key] = (acc[key] || 0) + val;
      return acc;
    }, {});
  const consumptionValues = TOOL_TYPES.map((type) => consumptionByType[type] || 0);
  const maxConsumption = Math.max(
    50,
    Math.ceil(Math.max(0, ...consumptionValues) / 10) * 10
  );
  const tickStep = maxConsumption <= 100 ? 10 : Math.ceil(maxConsumption / 50) * 10;
  const consumptionTicks = [];
  for (let v = 0; v <= maxConsumption; v += tickStep) {
    consumptionTicks.push(v);
  }
  const consumptionPoints = TOOL_TYPES.map((type, i) => {
    const val = consumptionValues[i];
    return {
      x: padL + (i * plotW) / (TOOL_TYPES.length - 1),
      y: padT + plotH - (val / maxConsumption) * plotH,
      val,
      label: type,
    };
  });
  const { line: consLinePath, area: consAreaPath } =
    buildSmoothPaths(consumptionPoints);

  const headerInfo = getHeaderInfo();

  return (
    <div className="admin-layout">
      {/* Fixed Left Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="brand-logo">AP</div>
          <div className="brand-text">
            <h2>Admin Panel</h2>
            <span>Tool & Part System</span>
          </div>
        </div>

        <ul className="sidebar-menu">
          {menuItems.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className={`sidebar-item ${activeMenu === item.id ? 'active' : ''}`}
                onClick={() => setActiveMenu(item.id)}
              >
                <span className="sidebar-icon">{item.icon}</span>
                <span>{item.label}</span>
              </button>
            </li>
          ))}
        </ul>

        <div className="sidebar-footer">v1.0 • Master Inventory</div>
      </aside>

      {/* Scrollable Right Content Area */}
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-title">
            <h1>{headerInfo.title}</h1>
            <p>{headerInfo.subtitle}</p>
          </div>
          <div className="admin-badge">
            <div className="admin-avatar">A</div>
            <span>Admin</span>
          </div>
        </header>

        <main className="content">
          {activeMenu === 'dashboard' && (
            <div className="dashboard-bg">
              <div className="stats-grid">
                <div className="stat-card">
                  <p>Total Tools</p>
                  <h2>{tools.length}</h2>
                </div>
                <div className="stat-card green">
                  <p>Total Parts</p>
                  <h2>{savedParts.length}</h2>
                </div>
              </div>

              <div className="card">
                <h2 className="section-title" style={{ marginBottom: '14px' }}>
                  Quick Actions
                </h2>
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setActiveMenu('tool-details')}
                  >
                    Tool Details
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setActiveMenu('part-master')}
                  >
                    Part Master
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeMenu === 'tool-details' && (
            <div className="card">
              <div className="toolbar">
                <div className="title-group">
                  <h2 className="section-title">TOOL DETAILS TILL 9-12-2026</h2>
                  <span className="count-pill">{tools.length} Tools</span>
                </div>
                <button
                  type="submit"
                  form="add-tool-form"
                  className="btn btn-primary add-tool-submit"
                >
                  + Add Tool
                </button>
              </div>

              <div className="purchase-info-bar">
                <div className="purchase-field">
                  <label htmlFor="vendor-input">Vendor</label>
                  <input
                    id="vendor-input"
                    type="text"
                    placeholder="Enter vendor name"
                    value={purchaseInfo.vendor}
                    onChange={(e) =>
                      setPurchaseInfo({ ...purchaseInfo, vendor: e.target.value })
                    }
                  />
                </div>
                <div className="purchase-field">
                  <label htmlFor="invoice-input">Invoice</label>
                  <input
                    id="invoice-input"
                    type="text"
                    placeholder="Enter invoice no."
                    value={purchaseInfo.invoice}
                    onChange={(e) =>
                      setPurchaseInfo({ ...purchaseInfo, invoice: e.target.value })
                    }
                  />
                </div>
                <div className="purchase-field">
                  <label htmlFor="date-input">Date</label>
                  <input
                    id="date-input"
                    type="date"
                    value={purchaseInfo.date}
                    onChange={(e) =>
                      setPurchaseInfo({ ...purchaseInfo, date: e.target.value })
                    }
                  />
                </div>
                <div className="purchase-field">
                  <label htmlFor="po-input">Purchase Order</label>
                  <input
                    id="po-input"
                    type="text"
                    placeholder="Enter PO number"
                    value={purchaseInfo.purchaseOrder}
                    onChange={(e) =>
                      setPurchaseInfo({
                        ...purchaseInfo,
                        purchaseOrder: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="purchase-field">
                  <label htmlFor="value-input">Value</label>
                  <input
                    id="value-input"
                    type="text"
                    placeholder="Enter value"
                    value={purchaseInfo.value || ''}
                    onChange={(e) =>
                      setPurchaseInfo({
                        ...purchaseInfo,
                        value: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <form id="add-tool-form" className="add-form" onSubmit={handleAddTool}>
                {toolRows.map((row, rowIndex) => (
                  <div key={row.rowId} className="tool-row-block">
                    <div className="tool-entry-row">
                      <div className="form-field">
                        {rowIndex === 0 && <label>Tool Type</label>}
                        <select
                          value={row.toolType}
                          onChange={(e) =>
                            handleRowFieldChange(row.rowId, 'toolType', e.target.value)
                          }
                          required
                        >
                          {TOOL_TYPES.map((type) => (
                            <option key={type} value={type}>
                              {type}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="form-field">
                        {rowIndex === 0 && <label>Tool Dia</label>}
                        <input
                          type="text"
                          placeholder="e.g. 0.5"
                          value={row.toolDia}
                          onChange={(e) =>
                            handleRowFieldChange(row.rowId, 'toolDia', e.target.value)
                          }
                          required
                        />
                      </div>
                      <div className="form-field">
                        {rowIndex === 0 && <label>Flute Length</label>}
                        <input
                          type="text"
                          placeholder="e.g. 6"
                          value={row.fluteLength}
                          onChange={(e) =>
                            handleRowFieldChange(
                              row.rowId,
                              'fluteLength',
                              e.target.value
                            )
                          }
                        />
                      </div>
                      <div className="form-field">
                        {rowIndex === 0 && <label>Shank Dia</label>}
                        <input
                          type="text"
                          placeholder="e.g. 3"
                          value={row.shankDia}
                          onChange={(e) =>
                            handleRowFieldChange(row.rowId, 'shankDia', e.target.value)
                          }
                        />
                      </div>
                      <div className="form-field">
                        {rowIndex === 0 && <label>OAL</label>}
                        <input
                          type="text"
                          placeholder="e.g. 50"
                          value={row.oal}
                          onChange={(e) =>
                            handleRowFieldChange(row.rowId, 'oal', e.target.value)
                          }
                        />
                      </div>
                      <div className="form-field">
                        {rowIndex === 0 && <label>Drawing</label>}
                        <div className="drawing-input-group">
                          <input
                            type="text"
                            placeholder="e.g. 1500.248.1902.08"
                            value={row.drawingInput}
                            onChange={(e) =>
                              handleRowFieldChange(
                                row.rowId,
                                'drawingInput',
                                e.target.value
                              )
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddDrawingToRow(row.rowId);
                              }
                            }}
                          />
                          <button
                            type="button"
                            className="btn-add-drawing"
                            onClick={() => handleAddDrawingToRow(row.rowId)}
                            title="Add Drawing"
                          >
                            +
                          </button>
                        </div>
                      </div>
                      <div className="form-field">
                        {rowIndex === 0 && <label>Quantity</label>}
                        <input
                          type="number"
                          min="0"
                          placeholder="1"
                          value={row.quantity}
                          onChange={(e) =>
                            handleRowFieldChange(row.rowId, 'quantity', e.target.value)
                          }
                        />
                      </div>
                      <div className="row-actions">
                        {rowIndex === 0 ? (
                          <button
                            type="button"
                            className="btn-row-add"
                            onClick={handleAddToolRow}
                            title="Add another row"
                          >
                            +
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn-row-remove"
                            onClick={() => handleRemoveToolRow(row.rowId)}
                            title="Remove this row"
                          >
                            −
                          </button>
                        )}
                      </div>
                    </div>
                    {row.drawings.length > 0 && (
                      <div className="drawing-tags-bar">
                        {row.drawings.map((drawing) => (
                          <span key={drawing} className="drawing-chip">
                            {drawing}
                            <button
                              type="button"
                              className="drawing-remove"
                              onClick={() =>
                                handleRemoveDrawingFromRow(row.rowId, drawing)
                              }
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </form>

              {duplicateError && (
                <div className="error-banner">
                  <span>⚠️ {duplicateError}</span>
                  <button
                    type="button"
                    className="error-close-btn"
                    onClick={() => setDuplicateError('')}
                  >
                    ×
                  </button>
                </div>
              )}

              {addedMessage && (
                <div className="success-banner">
                  <span>✓ {addedMessage}</span>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: '4px 10px', fontSize: '12px' }}
                    onClick={() => setActiveMenu('tool-entries')}
                  >
                    Open Tool Entries
                  </button>
                </div>
              )}
            </div>
          )}

          {activeMenu === 'tool-entries' && (
            <div className="card">
              <div className="toolbar">
                <div className="title-group">
                  <h2 className="section-title">Tool Entries</h2>
                  <span className="count-pill">{filteredTools.length} Tools</span>
                </div>
                <div className="search-box">
                  <span className="search-icon">🔍</span>
                  <input
                    type="text"
                    className="search-input"
                    placeholder="Search tools, vendor, invoice..."
                    value={toolSearch}
                    onChange={(e) => {
                      setToolSearch(e.target.value);
                      setToolPage(1);
                    }}
                  />
                </div>
              </div>

              <div className="table-wrapper">
                <table className="data-table entries-table">
                  <thead>
                    <tr>
                      <th>SR NO</th>
                      <th>ID</th>
                      <th>Vendor</th>
                      <th>Invoice</th>
                      <th>Date</th>
                      <th>Purchase Order</th>
                      <th>Value</th>
                      <th>Description</th>
                      <th>Drawing</th>
                      <th>Quantity</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedTools.length > 0 ? (
                      paginatedTools.map((tool, index) => {
                        const isSaved = savedParts.some((item) => item.id === tool.id);
                        const isToolActive = tool.isActive !== false;
                        return (
                          <tr
                            key={tool.id}
                            className={isToolActive ? '' : 'row-inactive'}
                          >
                            <td>
                              <span className="sr-badge">
                                {(safeToolPage - 1) * ITEMS_PER_PAGE + index + 1}
                              </span>
                            </td>
                            <td>
                              <span className="type-badge">
                                {getToolCode(
                                  tool,
                                  (safeToolPage - 1) * ITEMS_PER_PAGE + index
                                )}
                              </span>
                            </td>
                            <td className="num-cell">{tool.vendor || '—'}</td>
                            <td className="num-cell">{tool.invoice || '—'}</td>
                            <td className="num-cell">{tool.date || '—'}</td>
                            <td className="num-cell">{tool.purchaseOrder || '—'}</td>
                            <td className="num-cell">{tool.value || '—'}</td>
                                <td>
                                  <span className="part-spec-chip">
                                    {`${tool.toolType.toLowerCase()} ${tool.toolDia} * ${tool.fluteLength} * ${tool.shankDia} * ${tool.oal}`}
                                  </span>
                                </td>
                                <td>
                                  {getToolDrawings(tool).length > 0 ? (
                                    <span className="drawing-count-badge">
                                      {getToolDrawings(tool).length}
                                    </span>
                                  ) : (
                                    <span className="sr-empty">0</span>
                                  )}
                                </td>
                                <td className="num-cell">
                                  {tool.stock && tool.stock !== '0'
                                    ? tool.stock
                                    : tool.quantity || '1'}
                                </td>
                                <td>
                                  <div className="action-buttons">
                                    <button
                                      type="button"
                                      className={`btn btn-save ${isSaved ? 'saved' : ''}`}
                                      onClick={() => handleSaveTool(tool)}
                                    >
                                      {isSaved ? '✓ Saved' : 'Save'}
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-update"
                                      onClick={() => handleStartEdit(tool)}
                                    >
                                      Update
                                    </button>
                                    <button
                                      type="button"
                                      className={`btn btn-status-active ${
                                        isToolActive ? 'selected' : 'muted'
                                      }`}
                                      onClick={() => handleSetToolActive(tool.id, true)}
                                    >
                                      Active
                                    </button>
                                    <button
                                      type="button"
                                      className={`btn btn-status-inactive ${
                                        !isToolActive ? 'selected' : 'muted'
                                      }`}
                                      onClick={() => handleSetToolActive(tool.id, false)}
                                    >
                                      Inactive
                                    </button>
                                  </div>
                                </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan="11" className="empty-row">
                          No tools found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <Pagination
                currentPage={safeToolPage}
                totalItems={filteredTools.length}
                itemsPerPage={ITEMS_PER_PAGE}
                onPageChange={setToolPage}
              />
            </div>
          )}

          {activeMenu === 'part-master' && (
            <div className="card part-master-card">
              <div className="toolbar">
                <div className="title-group">
                  <div className="part-header-icon">📦</div>
                  <div>
                    <div className="title-group">
                      <h2 className="section-title">Part master</h2>
                      <span className="count-pill-green">
                        {filteredSavedParts.length} Saved
                      </span>
                    </div>
                    <p className="section-subtitle">
                      Saved tool specifications from Tool Details
                    </p>
                  </div>
                </div>
                <div className="search-box">
                  <span className="search-icon">🔍</span>
                  <input
                    type="text"
                    className="search-input"
                    placeholder="Search parts..."
                    value={partSearch}
                    onChange={(e) => setPartSearch(e.target.value)}
                  />
                </div>
              </div>

              {filteredSavedParts.length > 0 ? (
                <div className="table-wrapper">
                  <table className="data-table part-table">
                    <thead>
                      <tr>
                        <th style={{ width: '90px' }}>SR NO</th>
                        <th>Tool Details</th>
                        <th>Drawing</th>
                        <th style={{ width: '100px' }}>Stock</th>
                        <th>Consumption</th>
                        <th>TOOL LIFE (PARTS)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredSavedParts.map((item, index) => {
                        const matchedTool = tools.find((t) => t.id === item.id);
                        const stockValue =
                          matchedTool?.stock !== undefined && matchedTool?.stock !== '0'
                            ? matchedTool.stock
                            : '1';
                        const itemDrawings = matchedTool
                          ? getToolDrawings(matchedTool)
                          : item.drawings || [];
                        const hiddenCount = itemDrawings.length - 1;
                        const consumptionVal =
                          matchedTool?.consumption || item.consumption || '—';
                        const toolLifeVal =
                          matchedTool?.toolLifeParts || item.toolLifeParts || '—';
                        return (
                          <tr key={item.id}>
                            <td>
                              <span className="sr-badge">{index + 1}</span>
                            </td>
                            <td className="part-detail-cell">
                              <span className="part-spec-chip">{item.label}</span>
                            </td>
                            <td>
                              {itemDrawings.length > 0 ? (
                                <div className="drawing-list">
                                  <span className="drawing-chip">
                                    {itemDrawings[0]}
                                  </span>
                                  {hiddenCount > 0 && (
                                    <button
                                      type="button"
                                      className="drawing-more-btn"
                                      onClick={() =>
                                        setDrawingDialog({
                                          title: item.label,
                                          drawings: itemDrawings,
                                        })
                                      }
                                    >
                                      +{hiddenCount} more
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <span className="sr-empty">—</span>
                              )}
                            </td>
                            <td>
                              <span className="stock-value">{stockValue}</span>
                            </td>
                            <td className="num-cell">{consumptionVal}</td>
                            <td className="num-cell">{toolLifeVal}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="empty-state">
                  <div className="empty-state-icon">📦</div>
                  <h3>No saved parts yet</h3>
                  <p>Tool Details me kisi bhi row par Save button click karein.</p>
                </div>
              )}
            </div>
          )}

          {activeMenu === 'analytics' && (
            <div className="analytics-page">
              <div className="kpi-grid">
                <div className="kpi-card">
                  <div className="kpi-label">
                    <span className="kpi-dot blue">●</span> First Pass Yield (FPY)
                  </div>
                  <div className="kpi-value blue">96.8%</div>
                  <div className="kpi-trend green">↑ 1.2% FROM LAST MONTH</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">
                    <span className="kpi-dot red">●</span> Incoming Rejection Rate
                  </div>
                  <div className="kpi-value red">2.4%</div>
                  <div className="kpi-trend red">↑ 0.3% FROM LAST MONTH</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">
                    <span className="kpi-dot cyan">●</span> In-Process Rejection Rate
                  </div>
                  <div className="kpi-value cyan">1.8%</div>
                  <div className="kpi-trend green">↓ 0.5% FROM LAST MONTH</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">
                    <span className="kpi-dot green">●</span> Purchase Value
                  </div>
                  <div className="kpi-value green">
                    ₹{totalPurchaseValue.toLocaleString('en-IN')}
                  </div>
                  <div className="kpi-trend green">↑ TOTAL RECORDED VALUE</div>
                </div>
              </div>

              <div className="charts-grid">
                <div className="card chart-card">
                  <h3 className="chart-title">📈 Weekly Tool Trends</h3>
                  <div className="svg-chart-wrap">
                    <svg viewBox={`0 0 ${chartW} ${chartH}`} className="trend-svg">
                      <defs>
                        <linearGradient id="trendAreaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#4f6ef7" stopOpacity="0.24" />
                          <stop offset="100%" stopColor="#4f6ef7" stopOpacity="0.02" />
                        </linearGradient>
                      </defs>
                      {weekTicks.map((weekVal, idx) => {
                        const y = padT + plotH - (weekVal / maxWeeks) * plotH;
                        const prevVal = idx > 0 ? weekTicks[idx - 1] : 0;
                        return (
                          <g key={weekVal}>
                            <line
                              x1={padL}
                              y1={y}
                              x2={chartW - padR}
                              y2={y}
                              stroke="#e2e8f0"
                              strokeWidth="1"
                            />
                            <text
                              x={padL - 8}
                              y={y + 4}
                              textAnchor="end"
                              className="chart-axis-text"
                            >
                              {weekVal === 0
                                ? '0 Week'
                                : `${prevVal}-${weekVal} Week`}
                            </text>
                          </g>
                        );
                      })}
                      {chartPoints.map((pt) => (
                        <g key={pt.label}>
                          <line
                            x1={pt.x}
                            y1={padT}
                            x2={pt.x}
                            y2={padT + plotH}
                            stroke="#f1f5f9"
                            strokeWidth="1"
                          />
                          <text
                            x={pt.x}
                            y={padT + plotH + 16}
                            textAnchor="end"
                            transform={`rotate(-24 ${pt.x} ${padT + plotH + 16})`}
                            className="chart-axis-text"
                          >
                            {pt.label}
                          </text>
                        </g>
                      ))}
                      <path d={areaPath} fill="url(#trendAreaGrad)" />
                      <path
                        d={linePath}
                        fill="none"
                        stroke="#4f6ef7"
                        strokeWidth="2.5"
                      />
                      {chartPoints.map((pt) => {
                        const isHovered =
                          hoveredChartPoint?.chart === 'weekly' &&
                          hoveredChartPoint?.label === pt.label;
                        return (
                          <circle
                            key={pt.label}
                            cx={pt.x}
                            cy={pt.y}
                            r={isHovered ? 6.5 : 4.5}
                            fill={isHovered ? '#4f6ef7' : '#ffffff'}
                            stroke="#4f6ef7"
                            strokeWidth="2"
                            style={{ cursor: 'pointer' }}
                            onMouseEnter={() =>
                              setHoveredChartPoint({
                                chart: 'weekly',
                                label: pt.label,
                                metric: `${pt.val} Week`,
                                leftPct: (pt.x / chartW) * 100,
                                topPct: (pt.y / chartH) * 100,
                              })
                            }
                            onMouseLeave={() => setHoveredChartPoint(null)}
                          />
                        );
                      })}
                    </svg>
                    {hoveredChartPoint?.chart === 'weekly' && (
                      <div
                        className={`chart-tooltip ${
                          hoveredChartPoint.topPct < 45 ? 'below' : ''
                        }`}
                        style={{
                          left: `${Math.min(84, Math.max(16, hoveredChartPoint.leftPct))}%`,
                          top: `${hoveredChartPoint.topPct}%`,
                        }}
                      >
                        <div className="tooltip-title">{hoveredChartPoint.label}</div>
                        <div className="tooltip-metric">{hoveredChartPoint.metric}</div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="card chart-card">
                  <h3 className="chart-title">⏱️ Tool Distribution</h3>
                  <div className="dist-total">
                    ₹ {totalPurchaseValue.toLocaleString('en-IN')}
                  </div>
                  <div className="dist-list">
                    {typeDistribution.map(([type, count]) => {
                      const pct = tools.length
                        ? Math.round((count / tools.length) * 100)
                        : 0;
                      return (
                        <div key={type} className="dist-item">
                          <div className="dist-item-head">
                            <span>{type}</span>
                            <span>
                              {count} ({pct}%)
                            </span>
                          </div>
                          <div className="dist-bar-bg">
                            <div
                              className="dist-bar-fill"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="charts-grid">
                <div className="card chart-card">
                  <div className="chart-header-row">
                    <h3 className="chart-title" style={{ marginBottom: 0 }}>
                      📊 Tool Consumption (Pcs)
                    </h3>
                    <div className="chart-filter-box">
                      <label htmlFor="drawing-chart-filter">Drawing:</label>
                      <select
                        id="drawing-chart-filter"
                        value={selectedConsumptionDrawing}
                        onChange={(e) => setSelectedConsumptionDrawing(e.target.value)}
                      >
                        <option value="ALL">All Drawings</option>
                        {allDrawingsList.map((drawing) => (
                          <option key={drawing} value={drawing}>
                            {drawing}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="svg-chart-wrap">
                    <svg viewBox={`0 0 ${chartW} ${chartH}`} className="trend-svg">
                      <defs>
                        <linearGradient id="consAreaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#10b981" stopOpacity="0.24" />
                          <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
                        </linearGradient>
                      </defs>
                      {consumptionTicks.map((pcsVal) => {
                        const y = padT + plotH - (pcsVal / maxConsumption) * plotH;
                        return (
                          <g key={pcsVal}>
                            <line
                              x1={padL}
                              y1={y}
                              x2={chartW - padR}
                              y2={y}
                              stroke="#e2e8f0"
                              strokeWidth="1"
                            />
                            <text
                              x={padL - 8}
                              y={y + 4}
                              textAnchor="end"
                              className="chart-axis-text"
                            >
                              {pcsVal === 0
                                ? '0 Pcs'
                                : `${pcsVal - tickStep}-${pcsVal} Pcs`}
                            </text>
                          </g>
                        );
                      })}
                      {consumptionPoints.map((pt) => (
                        <g key={pt.label}>
                          <line
                            x1={pt.x}
                            y1={padT}
                            x2={pt.x}
                            y2={padT + plotH}
                            stroke="#f1f5f9"
                            strokeWidth="1"
                          />
                          <text
                            x={pt.x}
                            y={padT + plotH + 16}
                            textAnchor="end"
                            transform={`rotate(-24 ${pt.x} ${padT + plotH + 16})`}
                            className="chart-axis-text"
                          >
                            {pt.label}
                          </text>
                        </g>
                      ))}
                      <path d={consAreaPath} fill="url(#consAreaGrad)" />
                      <path
                        d={consLinePath}
                        fill="none"
                        stroke="#10b981"
                        strokeWidth="2.5"
                      />
                      {consumptionPoints.map((pt) => {
                        const isHovered =
                          hoveredChartPoint?.chart === 'consumption' &&
                          hoveredChartPoint?.label === pt.label;
                        const toolDrawings =
                          selectedConsumptionDrawing === 'ALL'
                            ? drawingsByToolType[pt.label] || []
                            : (drawingsByToolType[pt.label] || []).includes(
                                  selectedConsumptionDrawing
                                )
                              ? [selectedConsumptionDrawing]
                              : [];
                        return (
                          <circle
                            key={pt.label}
                            cx={pt.x}
                            cy={pt.y}
                            r={isHovered ? 6.5 : 4.5}
                            fill={isHovered ? '#10b981' : '#ffffff'}
                            stroke="#10b981"
                            strokeWidth="2"
                            style={{ cursor: 'pointer' }}
                            onMouseEnter={() =>
                              setHoveredChartPoint({
                                chart: 'consumption',
                                label: pt.label,
                                metric: `${pt.val} Pcs`,
                                drawings: toolDrawings,
                                leftPct: (pt.x / chartW) * 100,
                                topPct: (pt.y / chartH) * 100,
                              })
                            }
                            onMouseLeave={() => setHoveredChartPoint(null)}
                          />
                        );
                      })}
                    </svg>
                    {hoveredChartPoint?.chart === 'consumption' && (
                      <div
                        className={`chart-tooltip ${
                          hoveredChartPoint.topPct < 45 ? 'below' : ''
                        }`}
                        style={{
                          left: `${Math.min(84, Math.max(16, hoveredChartPoint.leftPct))}%`,
                          top: `${hoveredChartPoint.topPct}%`,
                        }}
                      >
                        <div className="tooltip-title">{hoveredChartPoint.label}</div>
                        <div className="tooltip-metric">{hoveredChartPoint.metric}</div>
                        <div className="tooltip-drawings">
                          Drawings ({hoveredChartPoint.drawings.length}):{' '}
                          {hoveredChartPoint.drawings.length > 0
                            ? hoveredChartPoint.drawings.join(', ')
                            : 'None'}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="card chart-card">
                  <h3 className="chart-title">🛠️ Tool-wise Running Drawings</h3>
                  <div className="tool-drawing-map-list">
                    {tools.filter((t) => getToolDrawings(t).length > 0).length > 0 ? (
                      tools
                        .filter((t) => getToolDrawings(t).length > 0)
                        .map((tool, idx) => (
                          <div key={tool.id} className="tool-drawing-map-item">
                            <div className="tool-drawing-map-head">
                              <span className="type-badge">
                                {getToolCode(tool, idx)} • {tool.toolType}
                              </span>
                              <span className="tool-drawing-spec">
                                {tool.toolDia} * {tool.fluteLength} * {tool.shankDia} *{' '}
                                {tool.oal}
                              </span>
                            </div>
                            <div className="drawing-list" style={{ justifyContent: 'flex-start' }}>
                              {getToolDrawings(tool).map((drawing) => (
                                <button
                                  key={drawing}
                                  type="button"
                                  className={`drawing-chip drawing-chip-btn ${
                                    selectedConsumptionDrawing === drawing ? 'selected' : ''
                                  }`}
                                  onClick={() =>
                                    setSelectedConsumptionDrawing(
                                      selectedConsumptionDrawing === drawing
                                        ? 'ALL'
                                        : drawing
                                    )
                                  }
                                  title="Click to filter graph by this drawing"
                                >
                                  {drawing}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))
                    ) : (
                      <p className="sr-empty" style={{ textAlign: 'center', padding: '20px 0' }}>
                        No drawings assigned to tools yet.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Drawings Dialog Box */}
      {drawingDialog && (
        <div
          className="dialog-overlay"
          onClick={() => setDrawingDialog(null)}
        >
          <div
            className="dialog-box"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="dialog-header">
              <div>
                <h3>All Drawings ({drawingDialog.drawings.length})</h3>
                <p>{drawingDialog.title}</p>
              </div>
              <button
                type="button"
                className="dialog-close-btn"
                onClick={() => setDrawingDialog(null)}
              >
                ×
              </button>
            </div>
            <div className="dialog-body">
              <div className="dialog-drawing-grid">
                {drawingDialog.drawings.map((drawing, idx) => (
                  <div key={drawing} className="dialog-drawing-item">
                    <span className="dialog-index">{idx + 1}.</span>
                    <span className="drawing-chip">{drawing}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="dialog-footer">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setDrawingDialog(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Update Tool Popup Dialog */}
      {editingToolId && editToolData && (
        <div className="dialog-overlay" onClick={handleCancelEdit}>
          <div
            className="dialog-box dialog-box-wide"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="dialog-header">
              <div>
                <h3>Update Tool ({getToolCode(editToolData)})</h3>
                <p>Edit tool and purchase details below</p>
              </div>
              <button
                type="button"
                className="dialog-close-btn"
                onClick={handleCancelEdit}
              >
                ×
              </button>
            </div>
            <div className="dialog-body">
              <div className="edit-popup-grid">
                <div className="form-field">
                  <label>Vendor</label>
                  <input
                    type="text"
                    value={editToolData.vendor || ''}
                    onChange={(e) =>
                      setEditToolData({ ...editToolData, vendor: e.target.value })
                    }
                  />
                </div>
                <div className="form-field">
                  <label>Invoice</label>
                  <input
                    type="text"
                    value={editToolData.invoice || ''}
                    onChange={(e) =>
                      setEditToolData({ ...editToolData, invoice: e.target.value })
                    }
                  />
                </div>
                <div className="form-field">
                  <label>Date</label>
                  <input
                    type="date"
                    value={editToolData.date || ''}
                    onChange={(e) =>
                      setEditToolData({ ...editToolData, date: e.target.value })
                    }
                  />
                </div>
                <div className="form-field">
                  <label>Purchase Order</label>
                  <input
                    type="text"
                    value={editToolData.purchaseOrder || ''}
                    onChange={(e) =>
                      setEditToolData({
                        ...editToolData,
                        purchaseOrder: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-field">
                  <label>Value</label>
                  <input
                    type="text"
                    value={editToolData.value || ''}
                    onChange={(e) =>
                      setEditToolData({ ...editToolData, value: e.target.value })
                    }
                  />
                </div>
                <div className="form-field">
                  <label>Tool Type</label>
                  <select
                    value={editToolData.toolType}
                    onChange={(e) =>
                      setEditToolData({ ...editToolData, toolType: e.target.value })
                    }
                  >
                    {TOOL_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label>Tool Dia</label>
                  <input
                    type="text"
                    value={editToolData.toolDia}
                    onChange={(e) =>
                      setEditToolData({ ...editToolData, toolDia: e.target.value })
                    }
                  />
                </div>
                <div className="form-field">
                  <label>Flute Length</label>
                  <input
                    type="text"
                    value={editToolData.fluteLength}
                    onChange={(e) =>
                      setEditToolData({
                        ...editToolData,
                        fluteLength: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-field">
                  <label>Shank Dia</label>
                  <input
                    type="text"
                    value={editToolData.shankDia}
                    onChange={(e) =>
                      setEditToolData({ ...editToolData, shankDia: e.target.value })
                    }
                  />
                </div>
                <div className="form-field">
                  <label>OAL</label>
                  <input
                    type="text"
                    value={editToolData.oal}
                    onChange={(e) =>
                      setEditToolData({ ...editToolData, oal: e.target.value })
                    }
                  />
                </div>
                <div className="form-field">
                  <label>Quantity</label>
                  <input
                    type="number"
                    min="0"
                    value={editToolData.quantity || ''}
                    onChange={(e) =>
                      setEditToolData({ ...editToolData, quantity: e.target.value })
                    }
                  />
                </div>
                <div className="form-field">
                  <label>Consumption</label>
                  <input
                    type="text"
                    placeholder="Enter consumption"
                    value={editToolData.consumption || ''}
                    onChange={(e) =>
                      setEditToolData({
                        ...editToolData,
                        consumption: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-field">
                  <label>TOOL LIFE (PARTS)</label>
                  <input
                    type="text"
                    placeholder="Enter tool life (parts)"
                    value={editToolData.toolLifeParts || ''}
                    onChange={(e) =>
                      setEditToolData({
                        ...editToolData,
                        toolLifeParts: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <div className="form-field" style={{ marginTop: '14px' }}>
                <label>Drawing</label>
                <div className="drawing-input-group">
                  <input
                    type="text"
                    placeholder="Add drawing..."
                    value={editDrawingInput}
                    onChange={(e) => setEditDrawingInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddDrawingToEditTool();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn-add-drawing"
                    onClick={handleAddDrawingToEditTool}
                  >
                    +
                  </button>
                </div>
                {(editToolData.drawings || []).length > 0 && (
                  <div className="drawing-tags-bar">
                    {(editToolData.drawings || []).map((drawing) => (
                      <span key={drawing} className="drawing-chip">
                        {drawing}
                        <button
                          type="button"
                          className="drawing-remove"
                          onClick={() => handleRemoveDrawingFromEditTool(drawing)}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="dialog-footer" style={{ gap: '10px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleCancelEdit}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleUpdateTool}
              >
                Update Tool
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default App;
