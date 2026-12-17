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
  const [copiedId, setCopiedId] = useState(null);
  const [editingToolId, setEditingToolId] = useState(null);
  const [editToolData, setEditToolData] = useState(null);
  const [drawingDialog, setDrawingDialog] = useState(null);
  const [deleteConfirmTool, setDeleteConfirmTool] = useState(null);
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

function getToolDrawings(tool) {
  if (Array.isArray(tool.drawings)) return tool.drawings;
  if (tool.drawing) return [tool.drawing];
  return [];
}

function createEmptyToolRow(rowId = Date.now()) {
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
      const nextEntries = validRows.map((row, idx) => {
        const pendingDrawing = (row.drawingInput || '').trim();
        const finalDrawings =
          pendingDrawing && !row.drawings.includes(pendingDrawing)
            ? [...row.drawings, pendingDrawing]
            : row.drawings;
        const initialStock = row.quantity !== '' ? row.quantity : '1';
        return {
          id: baseTime + idx,
          srNo: String(prev.length + idx + 1),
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

  const handleCopyPart = (item) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(item.label).catch(() => {});
    }
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1500);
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

  const handleConfirmDeleteTool = () => {
    if (!deleteConfirmTool) return;
    const id = deleteConfirmTool.id;
    setTools((prev) => prev.filter((item) => item.id !== id));
    setSavedParts((prev) => prev.filter((item) => item.id !== id));
    if (editingToolId === id) {
      setEditingToolId(null);
      setEditToolData(null);
    }
    setDeleteConfirmTool(null);
  };

  const filteredTools = tools.filter((item) => {
    const query = toolSearch.toLowerCase();
    return (
      item.srNo.toLowerCase().includes(query) ||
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
    return { title: 'Part Master', subtitle: 'Manage parts and materials' };
  };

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
                        const isEditing = editingToolId === tool.id;
                        return (
                          <tr key={tool.id}>
                            <td>
                              <span className="sr-badge">
                                {(safeToolPage - 1) * ITEMS_PER_PAGE + index + 1}
                              </span>
                            </td>
                            {isEditing ? (
                              <>
                                <td>
                                  <input
                                    type="text"
                                    className="inline-edit-input"
                                    value={editToolData.vendor || ''}
                                    onChange={(e) =>
                                      setEditToolData({
                                        ...editToolData,
                                        vendor: e.target.value,
                                      })
                                    }
                                  />
                                </td>
                                <td>
                                  <input
                                    type="text"
                                    className="inline-edit-input"
                                    value={editToolData.invoice || ''}
                                    onChange={(e) =>
                                      setEditToolData({
                                        ...editToolData,
                                        invoice: e.target.value,
                                      })
                                    }
                                  />
                                </td>
                                <td>
                                  <input
                                    type="date"
                                    className="inline-edit-input"
                                    style={{ width: '125px' }}
                                    value={editToolData.date || ''}
                                    onChange={(e) =>
                                      setEditToolData({
                                        ...editToolData,
                                        date: e.target.value,
                                      })
                                    }
                                  />
                                </td>
                                <td>
                                  <input
                                    type="text"
                                    className="inline-edit-input"
                                    value={editToolData.purchaseOrder || ''}
                                    onChange={(e) =>
                                      setEditToolData({
                                        ...editToolData,
                                        purchaseOrder: e.target.value,
                                      })
                                    }
                                  />
                                </td>
                                <td>
                                  <input
                                    type="text"
                                    className="inline-edit-input"
                                    value={editToolData.value || ''}
                                    onChange={(e) =>
                                      setEditToolData({
                                        ...editToolData,
                                        value: e.target.value,
                                      })
                                    }
                                  />
                                </td>
                                <td>
                                  <div className="inline-desc-editor">
                                    <select
                                      className="inline-edit-select"
                                      value={editToolData.toolType}
                                      onChange={(e) =>
                                        setEditToolData({
                                          ...editToolData,
                                          toolType: e.target.value,
                                        })
                                      }
                                    >
                                      {TOOL_TYPES.map((type) => (
                                        <option key={type} value={type}>
                                          {type}
                                        </option>
                                      ))}
                                    </select>
                                    <input
                                      type="text"
                                      className="inline-edit-input"
                                      placeholder="Dia"
                                      value={editToolData.toolDia}
                                      onChange={(e) =>
                                        setEditToolData({
                                          ...editToolData,
                                          toolDia: e.target.value,
                                        })
                                      }
                                    />
                                    <input
                                      type="text"
                                      className="inline-edit-input"
                                      placeholder="Flute"
                                      value={editToolData.fluteLength}
                                      onChange={(e) =>
                                        setEditToolData({
                                          ...editToolData,
                                          fluteLength: e.target.value,
                                        })
                                      }
                                    />
                                    <input
                                      type="text"
                                      className="inline-edit-input"
                                      placeholder="Shank"
                                      value={editToolData.shankDia}
                                      onChange={(e) =>
                                        setEditToolData({
                                          ...editToolData,
                                          shankDia: e.target.value,
                                        })
                                      }
                                    />
                                    <input
                                      type="text"
                                      className="inline-edit-input"
                                      placeholder="OAL"
                                      value={editToolData.oal}
                                      onChange={(e) =>
                                        setEditToolData({
                                          ...editToolData,
                                          oal: e.target.value,
                                        })
                                      }
                                    />
                                  </div>
                                </td>
                                <td>
                                  <div className="inline-drawing-editor">
                                    <div className="drawing-list">
                                      {(editToolData.drawings || []).map((drawing) => (
                                        <span key={drawing} className="drawing-chip">
                                          {drawing}
                                          <button
                                            type="button"
                                            className="drawing-remove"
                                            onClick={() =>
                                              handleRemoveDrawingFromEditTool(drawing)
                                            }
                                          >
                                            ×
                                          </button>
                                        </span>
                                      ))}
                                    </div>
                                    <div className="inline-drawing-add">
                                      <input
                                        type="text"
                                        className="inline-edit-input drawing-edit-input"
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
                                        className="btn-add-drawing small"
                                        onClick={handleAddDrawingToEditTool}
                                      >
                                        +
                                      </button>
                                    </div>
                                  </div>
                                </td>
                                <td>
                                  <input
                                    type="number"
                                    min="0"
                                    className="inline-edit-input"
                                    value={editToolData.quantity || ''}
                                    onChange={(e) =>
                                      setEditToolData({
                                        ...editToolData,
                                        quantity: e.target.value,
                                      })
                                    }
                                  />
                                </td>
                                <td>
                                  <div className="action-buttons">
                                    <button
                                      type="button"
                                      className="btn btn-save"
                                      onClick={handleUpdateTool}
                                    >
                                      Save
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-cancel"
                                      onClick={handleCancelEdit}
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </td>
                              </>
                            ) : (
                              <>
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
                                      className="btn btn-delete"
                                      onClick={() => setDeleteConfirmTool(tool)}
                                    >
                                      Delete
                                    </button>
                                  </div>
                                </td>
                              </>
                            )}
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan="10" className="empty-row">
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
                        <th style={{ width: '110px' }}>Stock</th>
                        <th style={{ width: '120px' }}>Status</th>
                        <th style={{ width: '120px' }}>Copy</th>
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
                            <td>
                              <span className="status-pill-saved">● Saved</span>
                            </td>
                            <td>
                              <button
                                type="button"
                                className={`btn btn-copy ${
                                  copiedId === item.id ? 'copied' : ''
                                }`}
                                onClick={() => handleCopyPart(item)}
                              >
                                {copiedId === item.id ? '✓ Copied' : 'Copy'}
                              </button>
                            </td>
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
      {/* Delete Confirmation Dialog */}
      {deleteConfirmTool && (
        <div
          className="dialog-overlay"
          onClick={() => setDeleteConfirmTool(null)}
        >
          <div
            className="dialog-box"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="dialog-header">
              <div>
                <h3>Confirm Delete</h3>
                <p>Are you sure you want to delete this tool?</p>
              </div>
              <button
                type="button"
                className="dialog-close-btn"
                onClick={() => setDeleteConfirmTool(null)}
              >
                ×
              </button>
            </div>
            <div className="dialog-body">
              <div className="part-spec-chip">
                {deleteConfirmTool.toolType} • {deleteConfirmTool.toolDia} *{' '}
                {deleteConfirmTool.fluteLength} * {deleteConfirmTool.shankDia} *{' '}
                {deleteConfirmTool.oal}
              </div>
            </div>
            <div className="dialog-footer" style={{ gap: '10px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeleteConfirmTool(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-delete"
                onClick={handleConfirmDeleteTool}
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
