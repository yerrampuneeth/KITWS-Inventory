import { initializeApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User, signOut } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { Purchase, Issue, StockItem, YearSheet } from '../types';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

let isSigningIn = false;
let cachedAccessToken: string | null = null;

// Initialize auth state listener.
export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  // Try retrieving cached token from memory or local storage
  const unsubscribe = onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (!cachedAccessToken) {
        cachedAccessToken = localStorage.getItem('kitsw_gdrive_token');
      }
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else {
        // If user is logged in but token is not in memory (e.g. reload),
        // we'll require a sign-in click to refresh token, or try silent token retrieval if supported.
        // To be safe, we let them click the button or trigger signIn.
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      localStorage.removeItem('kitsw_gdrive_token');
      if (onAuthFailure) onAuthFailure();
    }
  });
  return unsubscribe;
};

export const googleSignIn = async (loginHint?: string): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const provider = new GoogleAuthProvider();
    provider.addScope('https://www.googleapis.com/auth/spreadsheets');
    provider.addScope('https://www.googleapis.com/auth/drive.file');
    
    if (loginHint) {
      provider.setCustomParameters({ login_hint: loginHint });
    }

    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to get access token from Firebase Auth');
    }

    cachedAccessToken = credential.accessToken;
    localStorage.setItem('kitsw_gdrive_token', cachedAccessToken);
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error('Sign in error:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => {
  if (!cachedAccessToken) {
    cachedAccessToken = localStorage.getItem('kitsw_gdrive_token');
  }
  return cachedAccessToken;
};

export const setCachedAccessToken = (token: string | null) => {
  cachedAccessToken = token;
  if (token) {
    localStorage.setItem('kitsw_gdrive_token', token);
  } else {
    localStorage.removeItem('kitsw_gdrive_token');
  }
};

export const logoutUser = async () => {
  await signOut(auth);
  cachedAccessToken = null;
  localStorage.removeItem('kitsw_gdrive_token');
};

// --- GOOGLE DRIVE & GOOGLE SHEETS API UTILITIES ---

const fetchWithToken = async (url: string, options: RequestInit = {}): Promise<any> => {
  const token = getAccessToken();
  if (!token) {
    throw new Error('No Google OAuth access token available. Please sign in.');
  }

  const headers = {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const response = await fetch(url, { ...options, headers });
  if (!response.ok) {
    const errorBody = await response.text();
    console.error(`Google API Error on ${url}:`, errorBody);
    throw new Error(`Google API Error: ${response.status} ${response.statusText}. Details: ${errorBody}`);
  }

  return response.json();
};

// Find or Create KITSW Folder in Drive to keep things organized
export const getOrCreateKitswFolder = async (): Promise<string> => {
  try {
    const searchUrl = `https://www.googleapis.com/drive/v3/files?q=name='KITSW_Inventory_System' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
    const searchRes = await fetchWithToken(searchUrl);
    
    if (searchRes.files && searchRes.files.length > 0) {
      return searchRes.files[0].id;
    }

    // Create folder
    const createUrl = 'https://www.googleapis.com/drive/v3/files';
    const folderMetadata = {
      name: 'KITSW_Inventory_System',
      mimeType: 'application/vnd.google-apps.folder',
    };

    const folder = await fetchWithToken(createUrl, {
      method: 'POST',
      body: JSON.stringify(folderMetadata),
    });

    return folder.id;
  } catch (error) {
    console.error('Error in getOrCreateKitswFolder:', error);
    throw error;
  }
};

// List available inventory spreadsheets in KITSW folder
export const listInventorySheetsInDrive = async (): Promise<YearSheet[]> => {
  try {
    const folderId = await getOrCreateKitswFolder();
    const searchUrl = `https://www.googleapis.com/drive/v3/files?q='${folderId}' in parents and mimeType='application/vnd.google-apps.spreadsheet' and name contains 'KITSW_Inventory_' and trashed=false`;
    const searchRes = await fetchWithToken(searchUrl);

    if (!searchRes.files) return [];

    return searchRes.files.map((file: any) => {
      // name is e.g. KITSW_Inventory_2026
      const year = file.name.replace('KITSW_Inventory_', '');
      return {
        year,
        spreadsheetId: file.id,
      };
    }).sort((a: YearSheet, b: YearSheet) => b.year.localeCompare(a.year));
  } catch (error) {
    console.error('Error listing spreadsheets:', error);
    return [];
  }
};

// Initialize default items list for a fresh inventory sheet
const defaultStockItems: StockItem[] = [
  { name: 'Box Files', category: 'Stationery', minStockLimit: 10, description: 'Office document binder box files' },
  { name: 'White Paper', category: 'Stationery', minStockLimit: 50, description: 'A4 size JK Copier white paper sheets' },
  { name: 'Pencil', category: 'Stationery', minStockLimit: 20, description: 'Apsara drawing pencils' },
  { name: 'CL Books', category: 'Stationery', minStockLimit: 10, description: 'Centimeter line record books' },
  { name: 'Watch cells', category: 'Stationery', minStockLimit: 5, description: '1.5V AA/AAA cells for clocks' },
  { name: 'HI-WATT battery', category: 'Electrical', minStockLimit: 8, description: '9V batteries for wireless mikes' },
  { name: 'Marker Pen', category: 'Stationery', minStockLimit: 12, description: 'Black/Blue whiteboard markers' },
  { name: 'Switch Board', category: 'Electrical', minStockLimit: 5, description: 'Anchor 6-module switch board' },
  { name: 'Phenyl', category: 'Sanitation', minStockLimit: 10, description: 'Concentrated cleaning phenyl (Litre)' },
  { name: 'Drawing Sheets', category: 'Drawing Sheets', minStockLimit: 100, description: 'Engineering drawing sheets' },
  { name: 'Record Sheets', category: 'Records', minStockLimit: 200, description: 'KITSW college record answer booklets' },
];

// Create a new spreadsheet for a specific year
export const createYearInventorySheet = async (year: string): Promise<string> => {
  try {
    const folderId = await getOrCreateKitswFolder();
    const createUrl = 'https://www.googleapis.com/drive/v3/files';
    
    // Create spreadsheet metadata specifying folder parent
    const spreadsheetMetadata = {
      name: `KITSW_Inventory_${year}`,
      mimeType: 'application/vnd.google-apps.spreadsheet',
      parents: [folderId],
    };

    const sheetFile = await fetchWithToken(createUrl, {
      method: 'POST',
      body: JSON.stringify(spreadsheetMetadata),
    });

    const spreadsheetId = sheetFile.id;

    // Use Sheets BatchUpdate to setup our standard tabs: "Purchases", "Issues", "Items"
    const updateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`;
    
    // We add the worksheets
    const addSheetsPayload = {
      requests: [
        {
          addSheet: {
            properties: { title: 'Purchases' }
          }
        },
        {
          addSheet: {
            properties: { title: 'Issues' }
          }
        },
        {
          addSheet: {
            properties: { title: 'Items' }
          }
        }
      ]
    };

    await fetchWithToken(updateUrl, {
      method: 'POST',
      body: JSON.stringify(addSheetsPayload),
    });

    // Populate Headers for each sheet tab
    const populateHeadersUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`;
    
    const headersPayload = {
      valueInputOption: 'USER_ENTERED',
      data: [
        {
          range: 'Purchases!A1:L1',
          values: [[
            'Date', 'Supplier Name', 'Purchase Order No', 'Invoice No & Date', 
            'Article Name', 'Quantity', 'Rate', 'Amount', 'Misc Charges', 
            'Total', 'Ledger Folio No', 'Remarks'
          ]]
        },
        {
          range: 'Issues!A1:J1',
          values: [[
            'Indent No', 'Date', 'Department', 'Article Name', 
            'Quantity Indented', 'Quantity Supplied', 'Ledger Folio No', 'Rate', 'Amount', 'Remarks'
          ]]
        },
        {
          range: 'Items!A1:D1',
          values: [[
            'Name', 'Category', 'Min Stock Limit', 'Description'
          ]]
        }
      ]
    };

    await fetchWithToken(populateHeadersUrl, {
      method: 'POST',
      body: JSON.stringify(headersPayload),
    });

    // Pre-populate standard Items for immediate use
    const populateItemsUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Items!A2:D${defaultStockItems.length + 1}:append?valueInputOption=USER_ENTERED`;
    const itemsValues = defaultStockItems.map(item => [
      item.name, item.category, item.minStockLimit.toString(), item.description
    ]);

    await fetchWithToken(populateItemsUrl, {
      method: 'POST',
      body: JSON.stringify({ values: itemsValues }),
    });

    // Optional: Delete the default "Sheet1" that is created automatically to keep the file perfectly clean
    try {
      // Get sheet list to find Sheet1 ID
      const infoUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties`;
      const info = await fetchWithToken(infoUrl);
      const sheet1 = info.sheets.find((s: any) => s.properties.title === 'Sheet1');
      if (sheet1) {
        await fetchWithToken(updateUrl, {
          method: 'POST',
          body: JSON.stringify({
            requests: [
              {
                deleteSheet: { sheetId: sheet1.properties.sheetId }
              }
            ]
          }),
        });
      }
    } catch (e) {
      console.warn('Could not delete default Sheet1', e);
    }

    return spreadsheetId;
  } catch (error) {
    console.error(`Error creating inventory sheet for ${year}:`, error);
    throw error;
  }
};

// --- DATA ACCESS METHODS ---

// Fetch all Purchases
export const fetchPurchases = async (spreadsheetId: string): Promise<Purchase[]> => {
  try {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Purchases!A2:L1500`;
    const res = await fetchWithToken(url);
    if (!res.values) return [];

    return res.values.map((row: any[], index: number) => ({
      date: row[0] || '',
      supplierName: row[1] || '',
      purchaseOrderNo: row[2] || '',
      invoiceNoAndDate: row[3] || '',
      articleName: row[4] || '',
      quantity: Number(row[5]) || 0,
      rate: Number(row[6]) || 0,
      amount: Number(row[7]) || 0,
      miscCharges: Number(row[8]) || 0,
      total: Number(row[9]) || 0,
      ledger: row[10] || '',
      remarks: row[11] || '',
      rowIndex: index + 2, // 1-based index shifted for 1 header row
    }));
  } catch (error) {
    console.error('Error fetching purchases:', error);
    return [];
  }
};

// Add a Purchase
export const addPurchase = async (spreadsheetId: string, purchase: Purchase): Promise<void> => {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Purchases!A2:append?valueInputOption=USER_ENTERED`;
  const values = [[
    purchase.date,
    purchase.supplierName,
    purchase.purchaseOrderNo,
    purchase.invoiceNoAndDate,
    purchase.articleName,
    purchase.quantity.toString(),
    purchase.rate.toString(),
    purchase.amount.toString(),
    purchase.miscCharges.toString(),
    purchase.total.toString(),
    purchase.ledger,
    purchase.remarks
  ]];

  await fetchWithToken(url, {
    method: 'POST',
    body: JSON.stringify({ values }),
  });
};

// Update a Purchase row
export const updatePurchase = async (spreadsheetId: string, purchase: Purchase): Promise<void> => {
  if (!purchase.rowIndex) throw new Error('Cannot update purchase without rowIndex');
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Purchases!A${purchase.rowIndex}:L${purchase.rowIndex}?valueInputOption=USER_ENTERED`;
  const values = [[
    purchase.date,
    purchase.supplierName,
    purchase.purchaseOrderNo,
    purchase.invoiceNoAndDate,
    purchase.articleName,
    purchase.quantity.toString(),
    purchase.rate.toString(),
    purchase.amount.toString(),
    purchase.miscCharges.toString(),
    purchase.total.toString(),
    purchase.ledger,
    purchase.remarks
  ]];

  await fetchWithToken(url, {
    method: 'PUT',
    body: JSON.stringify({ values }),
  });
};

// Overwrite whole purchases values (for deletion, row management, etc.)
export const saveAllPurchases = async (spreadsheetId: string, purchases: Purchase[]): Promise<void> => {
  // Clear first
  const clearUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Purchases!A2:L1500:clear`;
  await fetchWithToken(clearUrl, { method: 'POST' });

  if (purchases.length === 0) return;

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Purchases!A2?valueInputOption=USER_ENTERED`;
  const values = purchases.map(p => [
    p.date,
    p.supplierName,
    p.purchaseOrderNo,
    p.invoiceNoAndDate,
    p.articleName,
    p.quantity.toString(),
    p.rate.toString(),
    p.amount.toString(),
    p.miscCharges.toString(),
    p.total.toString(),
    p.ledger,
    p.remarks
  ]);

  await fetchWithToken(url, {
    method: 'PUT',
    body: JSON.stringify({ values }),
  });
};

// Fetch all Issues
export const fetchIssues = async (spreadsheetId: string): Promise<Issue[]> => {
  try {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Issues!A2:J1500`;
    const res = await fetchWithToken(url);
    if (!res.values) return [];

    return res.values.map((row: any[], index: number) => ({
      indentNo: row[0] || '',
      date: row[1] || '',
      department: row[2] || '',
      articleName: row[3] || '',
      quantityIndented: Number(row[4]) || 0,
      quantitySupplied: Number(row[5]) || 0,
      ledger: row[6] || '',
      rate: Number(row[7]) || 0,
      amount: Number(row[8]) || 0,
      remarks: row[9] || '',
      rowIndex: index + 2,
    }));
  } catch (error) {
    console.error('Error fetching issues:', error);
    return [];
  }
};

// Add an Issue
export const addIssue = async (spreadsheetId: string, issue: Issue): Promise<void> => {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Issues!A2:append?valueInputOption=USER_ENTERED`;
  const values = [[
    issue.indentNo,
    issue.date,
    issue.department,
    issue.articleName,
    issue.quantityIndented.toString(),
    issue.quantitySupplied.toString(),
    issue.ledger,
    issue.rate.toString(),
    issue.amount.toString(),
    issue.remarks
  ]];

  await fetchWithToken(url, {
    method: 'POST',
    body: JSON.stringify({ values }),
  });
};

// Update an Issue row
export const updateIssue = async (spreadsheetId: string, issue: Issue): Promise<void> => {
  if (!issue.rowIndex) throw new Error('Cannot update issue without rowIndex');
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Issues!A${issue.rowIndex}:J${issue.rowIndex}?valueInputOption=USER_ENTERED`;
  const values = [[
    issue.indentNo,
    issue.date,
    issue.department,
    issue.articleName,
    issue.quantityIndented.toString(),
    issue.quantitySupplied.toString(),
    issue.ledger,
    issue.rate.toString(),
    issue.amount.toString(),
    issue.remarks
  ]];

  await fetchWithToken(url, {
    method: 'PUT',
    body: JSON.stringify({ values }),
  });
};

// Overwrite all Issues
export const saveAllIssues = async (spreadsheetId: string, issues: Issue[]): Promise<void> => {
  const clearUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Issues!A2:J1500:clear`;
  await fetchWithToken(clearUrl, { method: 'POST' });

  if (issues.length === 0) return;

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Issues!A2?valueInputOption=USER_ENTERED`;
  const values = issues.map(issue => [
    issue.indentNo,
    issue.date,
    issue.department,
    issue.articleName,
    issue.quantityIndented.toString(),
    issue.quantitySupplied.toString(),
    issue.ledger,
    issue.rate.toString(),
    issue.amount.toString(),
    issue.remarks
  ]);

  await fetchWithToken(url, {
    method: 'PUT',
    body: JSON.stringify({ values }),
  });
};

// Fetch all Stock Items (from Items sheet)
export const fetchStockItems = async (spreadsheetId: string): Promise<StockItem[]> => {
  try {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Items!A2:D500`;
    const res = await fetchWithToken(url);
    if (!res.values) return [];

    return res.values.map((row: any[], index: number) => ({
      name: row[0] || '',
      category: row[1] || '',
      minStockLimit: Number(row[2]) || 0,
      description: row[3] || '',
      rowIndex: index + 2,
    }));
  } catch (error) {
    console.error('Error fetching stock items:', error);
    return [];
  }
};

// Add a Stock Item
export const addStockItem = async (spreadsheetId: string, item: StockItem): Promise<void> => {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Items!A2:append?valueInputOption=USER_ENTERED`;
  const values = [[
    item.name,
    item.category,
    item.minStockLimit.toString(),
    item.description
  ]];

  await fetchWithToken(url, {
    method: 'POST',
    body: JSON.stringify({ values }),
  });
};

// Update a Stock Item row
export const updateStockItem = async (spreadsheetId: string, item: StockItem): Promise<void> => {
  if (!item.rowIndex) throw new Error('Cannot update item without rowIndex');
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Items!A${item.rowIndex}:D${item.rowIndex}?valueInputOption=USER_ENTERED`;
  const values = [[
    item.name,
    item.category,
    item.minStockLimit.toString(),
    item.description
  ]];

  await fetchWithToken(url, {
    method: 'PUT',
    body: JSON.stringify({ values }),
  });
};

// Overwrite all Stock Items
export const saveAllStockItems = async (spreadsheetId: string, items: StockItem[]): Promise<void> => {
  const clearUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Items!A2:D500:clear`;
  await fetchWithToken(clearUrl, { method: 'POST' });

  if (items.length === 0) return;

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Items!A2?valueInputOption=USER_ENTERED`;
  const values = items.map(item => [
    item.name,
    item.category,
    item.minStockLimit.toString(),
    item.description
  ]);

  await fetchWithToken(url, {
    method: 'PUT',
    body: JSON.stringify({ values }),
  });
};

// --- FILE UPLOAD TO GOOGLE DRIVE ---

export const uploadScannedBill = async (file: File): Promise<string> => {
  try {
    const folderId = await getOrCreateKitswFolder();
    
    // Step 1: Create a placeholder in Google Drive
    const metadata = {
      name: `${Date.now()}_${file.name}`,
      parents: [folderId],
    };

    // We do a multipart upload or simple media upload
    // Since browser JS supports FileReader, we can read as ArrayBuffer and send
    const arrayBuffer = await file.arrayBuffer();
    
    // We construct a multipart request
    const boundary = 'kitsw_multipart_boundary';
    const delimiter = `\r\n--${boundary}\r\n`;
    const closeDelimiter = `\r\n--${boundary}--`;
    
    const metadataPart = 
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` + 
      JSON.stringify(metadata);

    // Convert array buffer to base64 or construct Blob
    // Blob is the easiest way to send multipart content in fetch!
    const blobParts = [
      delimiter,
      metadataPart,
      `\r\n--${boundary}\r\n`,
      `Content-Type: ${file.type}\r\n\r\n`,
      arrayBuffer,
      closeDelimiter
    ];
    
    const multipartBody = new Blob(blobParts);
    
    const uploadUrl = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink,webContentLink';
    const token = getAccessToken();
    if (!token) {
      throw new Error('No Google OAuth token found. Sign in required.');
    }

    const response = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    });

    if (!response.ok) {
      throw new Error(`Upload failed: ${response.statusText}`);
    }

    const data = await response.json();
    return data.webViewLink || `https://drive.google.com/file/d/${data.id}/view`;
  } catch (error) {
    console.error('File upload error:', error);
    throw error;
  }
};
