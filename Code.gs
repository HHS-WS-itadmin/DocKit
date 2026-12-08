// ==========================================
// --- DocTemplate Library  --- (DocKit)
// ==========================================
// const DOCKIT_VERSION = "V1.7.00d"; // DEPLOYED V7
// const DOCKIT_VERSION = "V1.8.00d"; // Fixing cache issues - Deployed V8
// const DOCKIT_VERSION = "V1.8.10"; // Adding Status badge colors
// const DOCKIT_VERSION = "V1.8.20"; // Changing image links to preview
// const DOCKIT_VERSION = "V1.8.21"; // CLEAN-UP before deployment - DEPLOYED
// const DOCKIT_VERSION = "V1.8.22"; // Fix IGNORED_GROUP_MEMBERS bug - DEPLOYED
// const DOCKIT_VERSION = "V1.8.23"; // Adding default Item ID
// const DOCKIT_VERSION = "V1.8.31"; // Remove obsolete Header ZWS, processPlaceholder alias, and buildAsciiTree
// const DOCKIT_VERSION = "V1.8.32"; // Expose generateZwsBoundaries publicly
// const DOCKIT_VERSION = "V1.8.33"; // Include choice description in getDriveLabelChoices
// const DOCKIT_VERSION = "V1.8.34"; // 
const DOCKIT_VERSION = "V1.8.35"; // Audit fixes

/**************************************************************************************************
 * Library inserted in Apps Scripts as DocKit - has the following public functions:
 * 
 * --- FOLDER & CONTENT UTILITIES ---
 * getArchiveFolderHierarchy(docId, collectionRootId)
 *    - Retrieves the folder hierarchy (Item, Series, Collection) for a given document.
 * insertBodyContentAtTop(sourceContainer, targetBody)
 *    - Copies all elements from a source container and inserts them at the top of a target body.
 * copyContainerContents(sourceContainer, targetContainer)
 *    - Copies all elements from a source container into a target container (e.g., footers).
 * hexToRgb(hex, defaultHex)
 *    - Converts standard hex color strings (e.g., "#ffffff") into decimal RGB objects for Docs API.
 * 
 * --- ZERO-WIDTH SPACE (ZWS) PLACEHOLDER UTILITIES ---
 * generateZwsBoundaries(placeholder)
 *    - Generates unique invisible start/end Zero-Width Space boundary markers for a key.
 * getPlaceholderFromBody(placeholder)
 *    - Retrieves hidden metadata from the Document Body based on ZWS boundaries.
 * processPlaceholderSpaceBoundaries(placeholder, newContent, url)
 *    - Updates or inserts text in the Document Body using hidden boundaries, optionally hyperlinking it.
 * 
 * --- METADATA IMAGE UTILITIES ---
 * injectMetadataImage(propertiesObj)
 *    - Injects a 1x1 transparent image with metadata in its Alt-Text description.
 * readMetadataFromImage()
 *    - Reads metadata strictly from the 1x1 image in the document Body.
 * 
 * --- CLIENT-SIDE SCRIPT INJECTION ---
 * getChromeValidationScript()
 *    - Returns a client-side JavaScript snippet that defines a global function `isChromeBrowser()`.
 * 
 * --- METADATA & VERSIONING ---
 * getDocKitVersion()
 *    - Retrieves the current version of the DocKit Library.
 * 
 * --- ID GENERATION UTILITIES ---
 * generateCompactItemId(prefix, timeZone)
 *    - Generates a 10-char Crockford Base-32 date-coded ID (e.g., "H.26M.3K8M").
 * 
 * --- SHARING & PERMISSIONS ---
 * checkSharingRules(fileIds, targetRules, definedGroups, ignoredEmails)
 *    - Evaluates files against a target set of rules, returning a status code and list of violators.
 * applySharingRules(fileIds, targetRules, definedGroups, keepExtras, ignoredEmails)
 *    - Enforces rules by updating, adding, or removing user/group access automatically.
 * syncIgnoredGroupsToProperties(ignoredGroupEmails, targetProperties, propertyKey)
 *    - Expands group emails via AdminDirectory and persists the member list into ScriptProperties.
 * getExpandedIgnoredEmails(baseIgnoredEmails, storedGroupMembers)
 *    - Combines base ignored emails with pre-synced group member emails from ScriptProperties.
 *
 * Note: Functions ending in an underscore (e.g., generateZwsBoundaries_) are private internal helpers
 * 
 *  **************************************************************************************************/

/***************************************************************************************************
 * Retrieves the current version of the DocKit Library.
 * 
 * @returns {string} The version string.
 */

function getDocKitVersion() {
  console.log("DocKit: Serving library version: " + DOCKIT_VERSION);
  return DOCKIT_VERSION;
}

/***************************************************************************************************
 * Generates a compact, collision-resistant, chronological Item ID using Crockford Base-32.
 * Format: <PREFIX>.<YY><MONTH_CODE>.<2-char Date/Time Bucket><2-char Random> (e.g., "H.26M.3K8M")
 * Month codes (ABCDEFGHJKMN) skip 'I' and 'L' to avoid visual ambiguity with '1'.
 * 
 * @param {string} [prefix="H"] - Institution or collection prefix before the first dot.
 * @param {string} [timeZone] - IANA timezone string; defaults to Session.getScriptTimeZone().
 * @returns {string} The generated compact Item ID.
 */
function generateCompactItemId(prefix, timeZone) {
  const cleanPrefix = (prefix && typeof prefix === 'string' && prefix.trim() !== "") ? prefix.trim() : "H";
  const tz = timeZone || Session.getScriptTimeZone() || "America/New_York";
  const now = new Date();

  // Extract 2-digit year and 1-based month (1..12) in the target script timezone
  const yy = Utilities.formatDate(now, tz, "yy");
  const monthNum = parseInt(Utilities.formatDate(now, tz, "M"), 10); // 1 to 12
  const dayNum = parseInt(Utilities.formatDate(now, tz, "d"), 10);   // 1 to 31
  const hourNum = parseInt(Utilities.formatDate(now, tz, "H"), 10);  // 0 to 23
  const minNum = parseInt(Utilities.formatDate(now, tz, "m"), 10);   // 0 to 59

  // Crockford-safe month sequence (skips I and L)
  const monthCodes = "ABCDEFGHJKMN";
  const monthLetter = monthCodes.charAt(monthNum - 1) || "A";

  // Crockford Base-32 alphabet (excludes I, L, O, U)
  const crockford = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

  // 1. Encode elapsed minutes in the month (0..44,639) into a 2-char Base-32 bucket (0..1023)
  const minutesIntoMonth = ((dayNum - 1) * 1440) + (hourNum * 60) + minNum;
  const maxMonthMinutes = 31 * 1440; // 44,640
  const bucket = Math.min(1023, Math.floor((minutesIntoMonth / maxMonthMinutes) * 1024));
  const timePart = crockford.charAt(Math.floor(bucket / 32)) + crockford.charAt(bucket % 32);

  // 2. Generate 2 purely random Crockford Base-32 characters (1,024 combinations per ~43-min bucket)
  const randPart = crockford.charAt(Math.floor(Math.random() * 32)) + crockford.charAt(Math.floor(Math.random() * 32));

  const generatedId = cleanPrefix + "." + yy + monthLetter + "." + timePart + randPart;
  console.log("DocKit: Generated compact Item ID -> " + generatedId + " (TZ: " + tz + ")");
  return generatedId;
}

/***************************************************************************************************
 * Converts a Google Drive File ID or existing Drive URL into a standardized preview URL.
 * Format: https://drive.google.com/file/d/<FILE_ID>/preview?usp=drivesdk
 * 
 * @param {string} fileIdOrUrl - The Google Drive File ID or full Drive file URL.
 * @returns {string} The standardized preview URL, or empty string if invalid.
 */
function getDrivePreviewUrl(fileIdOrUrl) {
  if (!fileIdOrUrl || typeof fileIdOrUrl !== 'string') return "";
  const trimmed = fileIdOrUrl.trim();
  const urlMatch = trimmed.match(/\/d\/([-\w]{25,})/) || trimmed.match(/[?&]id=([-\w]{25,})/);
  const fallbackMatch = !urlMatch ? trimmed.match(/[-\w]{25,}/) : null;
  const fileId = urlMatch ? urlMatch[1] : (fallbackMatch ? fallbackMatch[0] : trimmed);
  const previewUrl = "https://drive.google.com/file/d/" + fileId + "/preview?usp=drivesdk";
  console.log("DocKit: Generated preview URL -> " + previewUrl);
  return previewUrl;
}

/***************************************************************************************************
 * Retrieves the folder hierarchy for the given document based on the HHS Archiving structure.
 * Anchors top-down from the HHS Collection root folder so both 3-level (Collection > Series)
 * and 4-level (Collection > Series > Item) paths resolve accurately without level shifting.
 * 
 * @param {string} [docId] - Optional. If omitted, uses the currently active document.
 * @param {string} [collectionRootId] - Optional. Defaults to HHS Collection root ("1XNm-5RLGgbRZjfmeQqrBWuci2SFh3CGa").
 * @returns {Object} An object containing the names and IDs of the folders at each level.
 */
function getArchiveFolderHierarchy(docId, collectionRootId) {
  if (!docId) {
    const doc = DocumentApp.getActiveDocument();
    if (!doc) throw new Error("No active document found.");
    docId = doc.getId();
  }
  
  const targetRootId = collectionRootId || "1XNm-5RLGgbRZjfmeQqrBWuci2SFh3CGa";
  const file = DriveApp.getFileById(docId);
  const path = [];
  
  // Climb up the folder tree (up to 8 levels to reach the Shared Drive root)
  let currentItem = file;
  for (let i = 0; i < 8; i++) {
    const parents = currentItem.getParents();
    if (parents.hasNext()) {
      const parent = parents.next();
      path.push({
        name: parent.getName(),
        id: parent.getId()
      });
      currentItem = parent;
    } else {
      break; // Reached the top or hit an access boundary
    }
  }

  // Check if the document resides inside the Master HHS Collection root folder
  const rootIdx = path.findIndex(function(p) { return p.id === targetRootId; });

  if (rootIdx !== -1) {
    // Top-down slice below HHS Collection: [0] = Collection (Level 2), [1] = Series (Level 3), [2] = Item (Level 4, optional)
    const belowRoot = path.slice(0, rootIdx).reverse();
    const colNode = belowRoot[0] || null;
    const serNode = belowRoot[1] || null;
    const itemNode = belowRoot[2] || null;
    const archiveNode = path[rootIdx] || null;
    const driveNode = path[rootIdx + 1] || null;

    return {
      collectionFolder: colNode ? colNode.name : "Not Found",
      collectionId:     colNode ? colNode.id : "",
      seriesFolder:     serNode ? serNode.name : "Not Found",
      seriesId:         serNode ? serNode.id : "",
      itemFolder:       itemNode ? itemNode.name : "Not Found",
      itemId:           itemNode ? itemNode.id : "",
      archiveRoot:      archiveNode ? archiveNode.name : "Not Found",
      sharedDrive:      driveNode ? driveNode.name : "Not Found",
      isInCollectionRoot: true,
      depthFromRoot:    belowRoot.length + 1, // 1 = HHS Collection, 2 = Collection, 3 = Series, 4 = Item
      rawPath:          path
    };
  }
  
  // Fallback for records outside HHS Collection (e.g., ~ Work in Progress or My Drive)
  return {
    itemFolder:         path[0] ? path[0].name : "Not Found",
    itemId:             path[0] ? path[0].id : "",
    seriesFolder:       path[1] ? path[1].name : "Not Found",
    seriesId:           path[1] ? path[1].id : "",
    collectionFolder:   path[2] ? path[2].name : "Not Found",
    collectionId:       path[2] ? path[2].id : "",
    archiveRoot:        path[3] ? path[3].name : "Not Found",
    sharedDrive:        path[4] ? path[4].name : "Not Found",
    isInCollectionRoot: false,
    depthFromRoot:      -1,
    rawPath:            path 
  };
}

/**********************************************************************************
 * Inserts all elements from a source container into a target body at the very top.
 * Iterates backwards to preserve the original document order.
 */
function insertBodyContentAtTop(sourceContainer, targetBody) {
  const numChildren = sourceContainer.getNumChildren();
  for (let i = numChildren - 1; i >= 0; i--) {
    const child = sourceContainer.getChild(i).copy();
    const type = child.getType();
    
    // Explicitly cast to prevent silent insertion failures
    if (type === DocumentApp.ElementType.PARAGRAPH) {
      targetBody.insertParagraph(0, child.asParagraph());
    } else if (type === DocumentApp.ElementType.TABLE) {
      targetBody.insertTable(0, child.asTable());
    } else if (type === DocumentApp.ElementType.LIST_ITEM) {
      targetBody.insertListItem(0, child.asListItem());
    } else if (type === DocumentApp.ElementType.EQUATION) {
      targetBody.insertEquation(0, child.asEquation());
    } else if (type === DocumentApp.ElementType.HORIZONTAL_RULE) {
      targetBody.insertHorizontalRule(0);
    } else if (type === DocumentApp.ElementType.PAGE_BREAK) {
      targetBody.insertPageBreak(0);
    } else if (type === DocumentApp.ElementType.INLINE_IMAGE) {
      targetBody.insertImage(0, child.asInlineImage().getBlob());
    }
  }
}

/*************************************************************************************
 * Copies all elements from a source container to a target container (e.g., footers).
 */
function copyContainerContents(sourceContainer, targetContainer) {
  // Capture the empty paragraph left behind by .clear()
  const initialEmptyPara = (targetContainer.getNumChildren() > 0 && targetContainer.getChild(0).getText() === "") 
                             ? targetContainer.getChild(0) : null;

  const numChildren = sourceContainer.getNumChildren();
  for (let i = 0; i < numChildren; i++) {
    const child = sourceContainer.getChild(i).copy();
    const type = child.getType();
    
    // Explicitly cast to prevent silent insertion failures
    if (type === DocumentApp.ElementType.PARAGRAPH) {
      targetContainer.appendParagraph(child.asParagraph());
    } else if (type === DocumentApp.ElementType.TABLE) {
      targetContainer.appendTable(child.asTable());
    } else if (type === DocumentApp.ElementType.LIST_ITEM) {
      targetContainer.appendListItem(child.asListItem());
    } else if (type === DocumentApp.ElementType.EQUATION) {
      targetContainer.appendEquation(child.asEquation());
    } else if (type === DocumentApp.ElementType.HORIZONTAL_RULE) {
      targetContainer.appendHorizontalRule();
    } else if (type === DocumentApp.ElementType.PAGE_BREAK && typeof targetContainer.appendPageBreak === 'function') {
      targetContainer.appendPageBreak();
    } else if (type === DocumentApp.ElementType.INLINE_IMAGE) {
      targetContainer.appendImage(child.asInlineImage().getBlob());
    }
  }

  // Remove the original empty paragraph so it doesn't push the new footer down
  if (initialEmptyPara && targetContainer.getNumChildren() > 1) {
    initialEmptyPara.removeFromParent();
  }
}

/***************************************************************************************************
 * Dynamically updates or inserts document content using invisible Zero-Width Space Boundaries.
 * Only searches the body, not the headers or footers.
 * 
 * @param {string} placeholder - The raw key name (e.g., "user_profile" becomes "{{user_profile}}")
 * @param {string} newContent - The text (metadata) to insert into the document.
 * @param {string} [url] - Optional. The URL to hyperlink the inserted text.
 * **************************************************************************************************
 */
function processPlaceholderSpaceBoundaries(placeholder, newContent, url) {
  // Strip out brackets if they exist, then format it perfectly
  const cleanPlaceholder = placeholder.replace(/^{{|}}$/g, '');
  const fullPlaceholder = "{{" + cleanPlaceholder + "}}";
  
  const doc = DocumentApp.getActiveDocument();
  
  // Generate unique invisible boundaries based on the clean placeholder string
  const boundaries = generateZwsBoundaries_(cleanPlaceholder);

  // Pass the URL down to the execution helpers so they can apply the link during insertion
  // 1. Try to replace a typed {{placeholder}} FIRST
  if (executeZwsPlaceholderReplacement_(doc, fullPlaceholder, boundaries, newContent, url)) return;

  // 2. Try to update an existing hidden boundary
  if (executeZwsUpdate_(doc, boundaries, newContent, url)) return;

  // 3. Fallback to cursor insertion
  if (executeZwsCursorInsertion_(doc, boundaries, newContent, url)) return;

  DocumentApp.getUi().alert(
    "Where should this go?", 
    `We couldn't find '${fullPlaceholder}' or an existing update area.\n\nPlease click your cursor inside the document where you want this text to go, then try again.`, 
    DocumentApp.getUi().ButtonSet.OK
  );
}

// ==============================================================================
// Private helper functions (hidden from library consumers)
// ==============================================================================

/**
 * Generates unique start and end zero-width markers for a given string.
 * Converts characters to an invisible binary-like sequence to guarantee uniqueness.
 *
 * @param {string} placeholder - The raw placeholder key name (e.g., "ITEM_ID").
 * @returns {{start: string, end: string}} Object containing invisible start and end markers.
 */
function generateZwsBoundaries(placeholder) {
  const cleanKey = (placeholder || "").replace(/^{{|}}$/g, '');
  const uniqueHiddenId = cleanKey.split('').map(function(c) {
    return c.charCodeAt(0).toString(2).split('').map(function(b) {
      return b === '1' ? '\u200B' : '\u200C';
    }).join('');
  }).join('\u200D'); 
  
  const startMarker = '\u200B\u200D' + uniqueHiddenId + '\u200D\u200B';
  const endMarker = '\u200C\u200D' + uniqueHiddenId + '\u200D\u200C';
  
  return { start: startMarker, end: endMarker };
}

function generateZwsBoundaries_(placeholder) {
  return generateZwsBoundaries(placeholder);
}

function executeZwsUpdate_(doc, boundaries, newContent, url) {
  const body = doc.getBody();
  
  // Look for the unique start marker followed by anything (non-greedy), ending with the end marker.
  const regex = boundaries.start + ".*?" + boundaries.end;
  const found = body.findText(regex);
  
  if (!found) return false;

  const textElement = found.getElement().asText();
  const start = found.getStartOffset();
  const end = found.getEndOffsetInclusive();
  const insertStr = boundaries.start + newContent + boundaries.end;

  // 1. Capture exact formatting attributes of the placeholder
  const attrs = textElement.getAttributes(start);
  
  // 2. Insert new text
  textElement.insertText(start, insertStr);
  
  // 3. Force explicit formatting onto the new text (Defeats ZWS Roboto fallback)
  textElement.setAttributes(start, start + insertStr.length - 1, attrs);
  
  // 4. Apply URL if one was provided
  if (url) {
    textElement.setLinkUrl(start, start + insertStr.length - 1, url);
  }
  
  // 5. Delete old text
  textElement.deleteText(start + insertStr.length, end + insertStr.length);
  
  return true;
}

function executeZwsPlaceholderReplacement_(doc, fullPlaceholder, boundaries, newContent, url) {
  const body = doc.getBody();
  const escapedPlaceholder = fullPlaceholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const found = body.findText(escapedPlaceholder);
  
  if (!found) return false;

  const textElement = found.getElement().asText();
  const start = found.getStartOffset();
  const end = found.getEndOffsetInclusive();
  const insertStr = boundaries.start + newContent + boundaries.end;

  // 1. Capture exact formatting attributes of the placeholder
  const attrs = textElement.getAttributes(start);
  
  // 2. Insert new text
  textElement.insertText(start, insertStr);
  
  // 3. Force explicit formatting onto the new text (Defeats ZWS Roboto fallback)
  textElement.setAttributes(start, start + insertStr.length - 1, attrs);
  
  // 4. Apply URL if one was provided
  if (url) {
    textElement.setLinkUrl(start, start + insertStr.length - 1, url);
  }
  
  // 5. Delete old text
  textElement.deleteText(start + insertStr.length, end + insertStr.length);
  
  return true;
}

function executeZwsCursorInsertion_(doc, boundaries, newContent, url) {
  const cursor = doc.getCursor();
  if (!cursor) return false;

  // Capture the start offset based on where the cursor currently sits
  const isText = cursor.getElement().getType() === DocumentApp.ElementType.TEXT;
  const startOffset = isText ? cursor.getSurroundingTextOffset() : 0;

  const insertStr = boundaries.start + newContent + boundaries.end;
  const textElement = cursor.insertText(insertStr);
  
  if (!textElement) return false;

  // Apply URL if one was provided
  if (url) {
    const start = isText ? startOffset : 0;
    textElement.setLinkUrl(start, start + insertStr.length - 1, url);
  }

  return true;
}

/**
 * Helper utility to convert standard hex color strings (e.g. "#fefff4")
 * into the decimal RGB object required by the Advanced Google Docs API.
 */
function hexToRgb(hex, defaultHex) {
  hex = (hex || defaultHex || "ffffff").replace(/^#/, '');
  var bigint = parseInt(hex, 16);
  return {
    red: ((bigint >> 16) & 255) / 255,
    green: ((bigint >> 8) & 255) / 255,
    blue: (bigint & 255) / 255
  };
}

/**************************************************************************************************
 * Retrieves metadata from the Document Body based on the Zero-Width Space Boundaries.
 * 
 * @param {string} placeholder - The raw key name (e.g., "ITEM_TITLE")
 * @returns {string|null} The extracted text, "UNFILLED_PLACEHOLDER" if empty, or null if missing.
 */
function getPlaceholderFromBody(placeholder) {
  const doc = DocumentApp.getActiveDocument();
  const body = doc.getBody();

  const boundaries = generateZwsBoundaries_(placeholder);
  const cleanPlaceholder = placeholder.replace(/^{{|}}$/g, '');
  const fullPlaceholder = "{{" + cleanPlaceholder + "}}";
  
  // 1. Look for the raw {{placeholder}} FIRST
  const escapedPlaceholder = fullPlaceholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const foundRaw = body.findText(escapedPlaceholder);
  if (foundRaw) {
    return "UNFILLED_PLACEHOLDER"; 
  }

  // 2. Look for bounded text
  const regex = boundaries.start + ".*?" + boundaries.end;
  const found = body.findText(regex);
  if (found) {
    const textElement = found.getElement().asText();
    const matchText = textElement.getText().substring(
      found.getStartOffset(), 
      found.getEndOffsetInclusive() + 1
    );
    // Strip the invisible start and end boundaries, returning only the content
    const content = matchText.substring(boundaries.start.length, matchText.length - boundaries.end.length);
    return content;
  }

  return null;
}

/***************************************************************************************************
 * Injects a 1x1 transparent image with metadata in its Alt-Text description.
 * Actively cleans up any ghost images in all sections and forcefully injects into the BODY.
 * 
 * @param {Object} propertiesObj - The key-value pairs to store.
 **************************************************************************************************/
function injectMetadataImage(propertiesObj) {
  const doc = DocumentApp.getActiveDocument();
  
  // 1. Clean up existing metadata images EVERYWHERE (Limited to first 5 images per section for speed)
  const sections = [doc.getBody(), doc.getHeader(), doc.getFooter()];
  for (let s = 0; s < sections.length; s++) {
    if (sections[s]) {
      const images = sections[s].getImages();
      const limit = Math.min(5, images.length);
      for (let i = 0; i < limit; i++) {
        if (images[i].getAltTitle() === "DocKit_Meta") {
          images[i].removeFromParent();
        }
      }
    }
  }
  
  // 2. Programmatically generate a 1x1 transparent PNG using Base64
  const b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAAZdEVYdFNvZnR3YXJlAFBhaW50Lk5FVCB2My41LjbQg61aAAAADUlEQVQYV2P4//8/AwAI/AL+XvdLkQAAAABJRU5ErkJggg==";
  const blob = Utilities.newBlob(Utilities.base64Decode(b64), "image/png", "meta.png");
  
  // 3. Always inject at the very beginning of the BODY
  const body = doc.getBody();
  let firstChild = body.getNumChildren() > 0 ? body.getChild(0) : null;
  let inlineImg = null;

  if (firstChild && firstChild.getType() === DocumentApp.ElementType.PARAGRAPH) {
    inlineImg = firstChild.asParagraph().insertInlineImage(0, blob);
  } else {
    const paragraph = body.insertParagraph(0, "");
    inlineImg = paragraph.insertInlineImage(0, blob);
  }
  
  // 4. Set Alt-Text metadata
  inlineImg.setAltTitle("DocKit_Meta");
  inlineImg.setAltDescription(JSON.stringify(propertiesObj));
  
  console.log("Injected DocKit_Meta image safely into BODY");
}

/***************************************************************************************************
 * Reads metadata strictly from the 1x1 image in the document BODY.
 * Limited to scanning the first 5 images to preserve maximum performance.
 * 
 * @returns {Object|null} The parsed metadata object.
 **************************************************************************************************/
function readMetadataFromImage() {
  const doc = DocumentApp.getActiveDocument();
  const body = doc.getBody();
  
  if (!body) return null;
  
  const images = body.getImages();
  const limit = Math.min(5, images.length);
  
  for (let i = 0; i < limit; i++) {
    if (images[i].getAltTitle() === "DocKit_Meta") {
      try {
        const desc = images[i].getAltDescription();
        return JSON.parse(desc);
      } catch (e) {
        console.log("Failed to parse JSON from DocKit_Meta image: " + e.message);
        return null;
      }
    }
  }
  return null;
}

/***************************************************************************************************
 * Returns a client-side JavaScript snippet that defines a global function `isChromeBrowser()`.
 * 
 * USAGE INSTRUCTIONS:
 * 1. In your server-side .gs file, ensure you load your HTML using `HtmlService.createTemplateFromFile()`
 *    (do NOT use `createHtmlOutputFromFile`, as it cannot evaluate scriptlets).
 * 2. In your HTML file, inject the script inside script tags:
 *    <script>
 *      <?!= DocKit.getChromeValidationScript() ?>
 *    </script>
 * 3. Call the function in your client-side JS: `var isChrome = isChromeBrowser();`
 * 
 * BROWSER SPOOFING WARNING:
 * Modern versions of MS Edge actively mask their User-Agent strings to perfectly impersonate 
 * Google Chrome. Because Edge is built on the same underlying Chromium engine as Chrome, 
 * Workspace Add-ons generally function identically in both browsers. This validation intentionally 
 * accepts Chromium-based spoofing, allowing Edge users to work seamlessly while successfully 
 * blocking genuinely incompatible browsers like Firefox and Safari.
 * 
 * @returns {string} The client-side JavaScript code block.
 **************************************************************************************************/
function getChromeValidationScript() {
  console.log("DocKit: Serving Chromium validation script to client.");
  return `
    function isChromeBrowser() {
      var ua = navigator.userAgent || '';
      var vendor = navigator.vendor || '';
      
      // Allow Chromium-based browsers (including Edge which spoofs Chrome)
      var isChromium = /Chrome/i.test(ua) && /Google Inc/i.test(vendor);
      
      // Block known forks that have strict privacy shields which can break Apps Script (like Brave)
      var isBrave = (typeof navigator.brave !== 'undefined');
      
      return isChromium && !isBrave;
    }
  `;
}

/***************************************************************************************************
 * Generic Google Drive Permission Validator
 * Checks an array of file IDs against a target set of rules.
 * 
 * @param {Array} fileIds - Array of Google Drive File IDs. If null/empty, defaults to active document.
 * @param {Object} targetRules - Object mapping group names to expected roles (e.g., "Admins": "writer", "Public": "reader", "Members": "none").
 * @param {Array} definedGroups - The GROUPS array from config, mapping NAMES to GROUP_EMAILs.
 * @returns {number} 1 (Match), 2 (Match + Additional), 3 (Mismatch), 4 (Mismatch + Additional)
 **************************************************************************************************/
function checkSharingRules(fileIds, targetRules, definedGroups, ignoredEmails) {
  const ignored = ignoredEmails || [];
  if (!fileIds || fileIds.length === 0) {
    const doc = DocumentApp.getActiveDocument();
    if (!doc) return 1;
    fileIds = [doc.getId()];
  }

  let worstCase = 1;
  let allViolators = []; // Array to track inherited violators

  for (let i = 0; i !== fileIds.length; i++) {
    const fileId = fileIds[i];
    let hasMismatch = false;
    let hasAdditional = false;
    let hasInheritedViolation = false;

    try {
      // 1. Fetch live permissions using Advanced Drive Service
      const response = Drive.Permissions.list(fileId, {
        fields: 'permissions(id, type, emailAddress, role, permissionDetails)',
        supportsAllDrives: true
      });
      const currentPerms = response.permissions || [];
      
      // 2. Map target rules to Google Drive API identifiers
      const expectedPerms = {};
      const ruleKeys = Object.keys(targetRules);
      
      for (let k = 0; k < ruleKeys.length; k++) {
        const groupName = ruleKeys[k];
        let expectedRole = targetRules[groupName];
        
        // Map folder-level roles to file-level equivalents to prevent Drive API errors
        if (expectedRole === "fileOrganizer" || expectedRole === "organizer") {
          expectedRole = "writer";
        }
        
        let identifier = "";
        
        if (groupName === "Public") {
          identifier = "anyone";
        } else if (groupName === "Domain") {
          identifier = "domain";
        } else {
          // Find the email mapped to this group name
          const matchedGroup = definedGroups.find(function(g) { return g.NAME === groupName; });
          if (matchedGroup && matchedGroup.GROUP_EMAIL) {
            identifier = matchedGroup.GROUP_EMAIL.toLowerCase();
          }
        }
        
        if (identifier !== "") {
          expectedPerms[identifier] = expectedRole;
        }
      }

      // 3. Evaluate live permissions vs. expected rules
      const matchedIdentifiers = [];
      
      for (let p = 0; p < currentPerms.length; p++) {
        const perm = currentPerms[p];
        if (perm.role === 'owner') continue; // Always ignore the file owner
        
        // Check if this permission is inherited from a parent folder or Shared Drive
        let isInherited = false;
        if (perm.permissionDetails) {
          for (let d = 0; d < perm.permissionDetails.length; d++) {
            if (perm.permissionDetails[d].inherited) {
              isInherited = true;
              break;
            }
          }
        }
        
        let permIdentifier = "";
        if (perm.type === 'anyone') {
          permIdentifier = "anyone";
        } else if (perm.type === 'domain') {
          permIdentifier = "domain";
        } else if (perm.emailAddress) {
          permIdentifier = perm.emailAddress.toLowerCase();
        }

        if (ignored.indexOf(permIdentifier) !== -1) {
          console.log("DocKit Check: Skipping ignored email " + permIdentifier);
          continue; // Completely skip this user
        }

        matchedIdentifiers.push(permIdentifier);

        if (expectedPerms[permIdentifier]) {
           const expected = expectedPerms[permIdentifier];
           
           // Normalize the live role from the API to match our file-level logic
           let normalizedLiveRole = perm.role;
           if (normalizedLiveRole === "fileOrganizer" || normalizedLiveRole === "organizer") {
             normalizedLiveRole = "writer";
           }
           
           if (expected === "none") {
             if (isInherited) {
               console.log("DocKit Check: Inherited violation for " + permIdentifier + " (Expected none)");
               hasInheritedViolation = true;
               allViolators.push(permIdentifier + " (Inherited, expected none)");
             } else {
               hasMismatch = true; 
               allViolators.push(permIdentifier + " (Has access, expected none)");
             }
           } else if (expected !== normalizedLiveRole) {
             if (isInherited && normalizedLiveRole === "writer") {
                console.log("DocKit Check: Inherited violation for " + permIdentifier + " (Cannot downgrade)");
                hasInheritedViolation = true;
                allViolators.push(permIdentifier + " (Inherited " + perm.role + ", expected " + expected + ")");
             } else {
                hasMismatch = true; 
                allViolators.push(permIdentifier + " (Has " + perm.role + ", expected " + expected + ")");
             }
           }
        } else {
           // Found a live permission that is NOT in our target rules
           // Implicitly, this means they should not have access.
           if (isInherited) {
             console.log("DocKit Check: Inherited violation for unexpected entity: " + permIdentifier);
             hasInheritedViolation = true; 
             allViolators.push(permIdentifier + " (Inherited unexpected access)");
           } else {
             hasAdditional = true;
             allViolators.push(permIdentifier + " (Unexpected extra access)");
           }
        }
      }

      // 4. Ensure no expected permissions are completely missing
      const expKeys = Object.keys(expectedPerms);
      for (let e = 0; e < expKeys.length; e++) {
        const expId = expKeys[e];
        const reqRole = expectedPerms[expId];
        
        // If we expected writer/reader, but it wasn't found at all
        if (reqRole !== "none" && matchedIdentifiers.indexOf(expId) === -1) {
          hasMismatch = true; 
          allViolators.push(expId + " (Missing " + reqRole + " access)");
        }
      }

      // 5. Determine the status code for this specific file
      let fileCase = 1;
      if (hasInheritedViolation && (hasMismatch || hasAdditional)) {
        fileCase = 6; // Inherited violation PLUS fixable mismatches
      } else if (hasInheritedViolation) {
        fileCase = 5; // ONLY inherited violations
      } else if (hasMismatch && hasAdditional) {
        fileCase = 4;
      } else if (hasMismatch) {
        fileCase = 3;
      } else if (hasAdditional) {
        fileCase = 2;
      }
      
      console.log("DocKit Permission Check [" + fileId + "]: Returned Case " + fileCase);

      // Keep the worst-case scenario across all checked files
      if (fileCase > worstCase) {
        worstCase = fileCase;
      }

    } catch (err) {
      console.warn("DocKit: Error checking permissions for " + fileId + ": " + err.message);
      // If we fail to read a file, assume mismatch (3) as a safety precaution unless we are already at 4
      if (worstCase !== 4) worstCase = 3; 
    }
  }

  console.log("DocKit Permission Check Final Result: Case " + worstCase);
      return {
        caseCode: worstCase,
        violators: Array.from(new Set(allViolators)) // Return array with duplicates removed
      };
}
/***************************************************************************************************
 * Applies Google Drive Permission Rules.
 * 
 * @param {Array} fileIds - Array of Google Drive File IDs. If null/empty, defaults to active document.
 * @param {Object} targetRules - Object mapping group names to expected roles (e.g., "Admins": "writer", "Public": "reader").
 * @param {Array} definedGroups - The GROUPS array mapping NAMES to GROUP_EMAILs.
 * @param {boolean} keepExtras - If false, removes any unknown users/groups. If true, leaves them alone.
 * @returns {boolean} true on success.
 **************************************************************************************************/
function applySharingRules(fileIds, targetRules, definedGroups, keepExtras, ignoredEmails) {
  const ignored = ignoredEmails || [];
  if (!fileIds || fileIds.length === 0) {
    const doc = DocumentApp.getActiveDocument();
    if (!doc) return false;
    fileIds = [doc.getId()];
  }

  // 1. Map target rules to Google Drive API identifiers
  const expectedPerms = {};
  const ruleKeys = Object.keys(targetRules);
  
  for (let k = 0; k < ruleKeys.length; k++) {
    const groupName = ruleKeys[k];
    let expectedRole = targetRules[groupName];
    
    // Map folder-level roles to file-level equivalents to prevent Drive API errors
    if (expectedRole === "fileOrganizer" || expectedRole === "organizer") {
      expectedRole = "writer";
    }
    
    let identifier = "";
    let permType = "user";
    
    if (groupName === "Public") {
      identifier = "anyone";
      permType = "anyone";
    } else if (groupName === "Domain") {
      identifier = "domain";
      permType = "domain";
    } else {
      const matchedGroup = definedGroups.find(function(g) { return g.NAME === groupName; });
      if (matchedGroup && matchedGroup.GROUP_EMAIL) {
        identifier = matchedGroup.GROUP_EMAIL.toLowerCase();
        permType = "group"; 
      }
    }
    
    if (identifier !== "") {
      expectedPerms[identifier] = { role: expectedRole, type: permType };
    }
  }

  // 2. Process each file
  for (let i = 0; i < fileIds.length; i++) {
    const fileId = fileIds[i];
    
    try {
      // Fetch live permissions
      const response = Drive.Permissions.list(fileId, {
        fields: 'permissions(id, type, emailAddress, role, permissionDetails)',
        supportsAllDrives: true
      });
      const currentPerms = response.permissions || [];
      
      // Map live permissions by identifier
      const livePermsMap = {};
      for (let p = 0; p < currentPerms.length; p++) {
        const perm = currentPerms[p];
        if (perm.role === 'owner') continue; // Never touch the owner
        
        // Identify if it is inherited
        let isInherited = false;
        if (perm.permissionDetails) {
          for (let d = 0; d < perm.permissionDetails.length; d++) {
            if (perm.permissionDetails[d].inherited) {
              isInherited = true;
              break;
            }
          }
        }
             
        // Store the inherited status on the permission object for easy access later
        perm.isInherited = isInherited;

        // Log the raw permission for debugging in case Google changes their API format
        console.log("DocKit Evaluating: Type=" + perm.type + ", Role=" + perm.role + ", ID=" + perm.id);
        
        let permIdentifier = "";
        if (perm.type === 'anyone' || perm.id === 'anyoneWithLink') {
          permIdentifier = "anyone";
        } else if (perm.type === 'domain' || perm.domain) {
          permIdentifier = "domain";
        } else if (perm.emailAddress) {
          permIdentifier = perm.emailAddress.toLowerCase();
        } else {
          permIdentifier = "unknown-entity-" + perm.id;
        }
        
        if (ignored.indexOf(permIdentifier) !== -1) {
          console.log("DocKit Apply: Skipping ignored entity " + permIdentifier);
          continue; // Completely skip this user
        }

        if (permIdentifier) {
          livePermsMap[permIdentifier] = perm;
        }
      }
      
      // 3. Apply expected rules (Update, Insert, or Remove expected 'none')
      const expKeys = Object.keys(expectedPerms);
      for (let e = 0; e < expKeys.length; e++) {
        const expId = expKeys[e];
        const target = expectedPerms[expId];
        const livePerm = livePermsMap[expId];
        
        if (target.role === "none") {
          // Rule says 'none'. If it exists AND is not inherited, remove it.
          if (livePerm && !livePerm.isInherited) {
            console.log("DocKit: Removing permission for " + expId + " on file " + fileId);
            Drive.Permissions.remove(fileId, livePerm.id, {supportsAllDrives: true});
          } else if (livePerm && livePerm.isInherited) {
            console.log("DocKit: Skipping removal for " + expId + " because permission is inherited.");
          }
        } else {
          // Rule says 'reader' or 'writer'
          if (livePerm) {
            // Normalize live role to match our file-level target role
            let normalizedLiveRole = livePerm.role;
            if (normalizedLiveRole === "fileOrganizer" || normalizedLiveRole === "organizer") {
              normalizedLiveRole = "writer";
            }
            
            // It exists, check if role needs updating
            if (normalizedLiveRole !== target.role) {
              // If it's inherited, we can't downgrade it. We can only upgrade by creating a direct permission.
              if (livePerm.isInherited && normalizedLiveRole === "writer") {
                console.log("DocKit: Cannot downgrade inherited permission for " + expId);
              } else {
                console.log("DocKit: Updating permission for " + expId + " to " + target.role + " on file " + fileId);
                Drive.Permissions.update({role: target.role}, fileId, livePerm.id, {supportsAllDrives: true});
              }
            }
          } else {
            // It doesn't exist, create it
            console.log("DocKit: Creating permission for " + expId + " as " + target.role + " on file " + fileId);
            const newResource = { role: target.role, type: target.type };
            const options = { supportsAllDrives: true };
            
            if (target.type === "group" || target.type === "user") {
              newResource.emailAddress = expId;
              options.sendNotificationEmail = false; // This parameter is strictly forbidden for 'anyone' or 'domain' types
            }
            
            Drive.Permissions.create(newResource, fileId, options);
          }
        }
      }
      
      // 4. Clean up unexpected extras (if keepExtras is false)
      if (!keepExtras) {
        const liveKeys = Object.keys(livePermsMap);
        for (let l = 0; l < liveKeys.length; l++) {
          const liveId = liveKeys[l];
          if (!expectedPerms[liveId]) {
            const extraPerm = livePermsMap[liveId];
            if (!extraPerm.isInherited) {
              console.log("DocKit: Removing unexpected extra permission for " + liveId + " on file " + fileId);
              Drive.Permissions.remove(fileId, extraPerm.id, {supportsAllDrives: true});
            } else {
              console.log("DocKit: Skipping removal of unexpected extra " + liveId + " because it is inherited.");
            }
          }
        }
      }
      
    } catch (err) {
      console.warn("DocKit: Error applying permissions to " + fileId + ": " + err.message);
      throw new Error("Failed to auto-fix Google Drive sharing permissions. Check the execution logs.");
    }
  }
  
  console.log("DocKit: Permission rules successfully applied.");
  return true;
}

/**
 * Generic utility to fetch and cache dropdown choices from any Google Drive Label field.
 * Uses ScriptCache to store the schema for 6 hours, eliminating redundant API calls.
 * 
 * @param {string} labelId - The ID of the Drive Label (e.g., "y6pL8F6G...")
 * @param {string} fieldId - The specific Field ID within the label (e.g., "BEA57AE06E")
 * @param {string} cacheKey - A unique string to name the cache (e.g., "STATUS_CHOICES")
 * @returns {Array} Array of objects containing title and value { title: "Published", value: "FDE4D7F74B" }
 */
function getDriveLabelChoices(labelId, fieldId, cacheKey) {
  const cache = CacheService.getScriptCache();
  const cachedChoices = cache.get(cacheKey);
  
  if (cachedChoices) {
    return JSON.parse(cachedChoices);
  }

  try {
    // Fetch the full schema via REST UrlFetchApp to bypass Advanced Service v2beta schema stripping
    const cleanId = labelId.startsWith('labels/') ? labelId : 'labels/' + labelId;
    const url = "https://drivelabels.googleapis.com/v2/" + cleanId + "?view=LABEL_VIEW_FULL";
    const resp = UrlFetchApp.fetch(url, {
      method: "get",
      headers: { "Authorization": "Bearer " + ScriptApp.getOAuthToken() },
      muteHttpExceptions: true
    });

    if (resp.getResponseCode() !== 200) {
      throw new Error("DriveLabels REST API Error (" + resp.getResponseCode() + "): " + resp.getContentText());
    }

    const label = JSON.parse(resp.getContentText());
    const field = (label.fields || []).find(function(f) { return f.id === fieldId; });
    
    if (!field || !field.selectionOptions || !field.selectionOptions.choices) {
      throw new Error("Field ID " + fieldId + " not found or has no dropdown choices.");
    }
    
    // Helper to convert Google RGB float object {red, green, blue} to hex string
    const rgbToHex = function(rgbObj, fallbackHex) {
      if (!rgbObj || (rgbObj.red === undefined && rgbObj.green === undefined && rgbObj.blue === undefined)) {
        return fallbackHex;
      }
      const r = Math.round((rgbObj.red || 0) * 255);
      const g = Math.round((rgbObj.green || 0) * 255);
      const b = Math.round((rgbObj.blue || 0) * 255);
      return "#" + [r, g, b].map(function(x) { return x.toString(16).padStart(2, '0'); }).join('');
    };

    // Map into a clean array using Google Drive's pre-computed displayHints.badgeColors
    const choices = field.selectionOptions.choices.map(function(choice) {
      let bgColor = "#e8eaed";
      let textColor = "#3c4043";

      const badgeColors = choice.displayHints && choice.displayHints.badgeColors ? choice.displayHints.badgeColors : null;
      if (badgeColors) {
        bgColor = rgbToHex(badgeColors.backgroundColor, bgColor);
        textColor = rgbToHex(badgeColors.foregroundColor, textColor);
      } else if (choice.properties && choice.properties.badgeConfig && choice.properties.badgeConfig.color) {
        bgColor = rgbToHex(choice.properties.badgeConfig.color, bgColor);
      }

      return {
        title: choice.properties.displayName,
        value: choice.id,
        description: (choice.properties && choice.properties.description) ? choice.properties.description : "",
        bgColor: bgColor,
        textColor: textColor
      };
    }).sort(function(a, b) { return a.title.localeCompare(b.title); });
    
    // Cache for 6 hours (21600 seconds)
    cache.put(cacheKey, JSON.stringify(choices), 21600);
    return choices;
  } catch (e) {
    console.error("DocKit: Error in getDriveLabelChoices for " + cacheKey + ": " + e.message);
    throw new Error("Failed to fetch label choices: " + e.message);
  }
}

/**
 * Clears cached Drive Label dropdown schemas from DocKit's internal ScriptCache.
 * 
 * @param {Array<string>} [cacheKeys] - Optional list of base cache keys to remove.
 */
function clearDriveLabelCache(cacheKeys) {
  const keys = cacheKeys || ["ITEM_TYPE_CHOICES", "STATUS_CHOICES", "VISIBILITY_CHOICES"];
  const cache = CacheService.getScriptCache();
  const keysToRemove = [];

  keys.forEach(function(k) {
    keysToRemove.push(k);
    keysToRemove.push(k + "_" + DOCKIT_VERSION);
  });

  cache.removeAll(keysToRemove);
  console.log("DocKit: Cleared label cache keys: " + keysToRemove.join(", "));
}

/**
 * Generic utility to fetch applied Workspace Labels for a specific Google Drive file.
 * 
 * @param {string} fileId - The Google Drive File ID.
 * @param {string} labelId - The exact Label ID to fetch (e.g., from CONFIG.LABELS.RECORD_STATUS.LABEL_ID).
 * @returns {Object|null} A dictionary of field IDs and their applied values/arrays, or null if the label is not applied.
 */
function getDriveFileLabels(fileId, labelId) {
  try {
    // Strip the 'labels/' prefix if present, as includeLabels expects raw IDs
    const rawLabelId = labelId.replace('labels/', '').split('@')[0];
    
    const fileMetadata = Drive.Files.get(fileId, {
      fields: "labelInfo",
      includeLabels: rawLabelId,
      supportsAllDrives: true
    });

    if (!fileMetadata.labelInfo || !fileMetadata.labelInfo.labels) {
      return null; // No labels applied
    }

    const appliedLabel = fileMetadata.labelInfo.labels.find(function(l) { 
      return l.id === rawLabelId || (l.id && l.id.includes(rawLabelId)); 
    });

    if (!appliedLabel || !appliedLabel.fields) {
      return null; // Specific label not found
    }

    // Convert the complex API response into a simple FieldID -> Value mapping
    const simplifiedFields = {};
    for (const fieldId in appliedLabel.fields) {
      const fieldData = appliedLabel.fields[fieldId];
      if (fieldData.selection && fieldData.selection.length > 0) {
        // Selection fields (dropdowns)
        let choice = fieldData.selection[0];
        simplifiedFields[fieldId] = typeof choice === 'object' ? (choice.id || choice.value) : choice;
      } else if (fieldData.text) {
        simplifiedFields[fieldId] = fieldData.text.join("\n");
      } else if (fieldData.dateString) {
        simplifiedFields[fieldId] = fieldData.dateString[0];
      } else if (fieldData.user) {
        simplifiedFields[fieldId] = fieldData.user[0].emailAddress;
      }
    }

    return simplifiedFields;
  } catch (e) {
    console.warn("DocKit: Error fetching labels for file " + fileId + ": " + e.message);
    return null;
  }
}

/***************************************************************************************************
 * Expands a list of internal groups via Admin Directory API and saves the deduplicated member
 * emails into the caller's ScriptProperties so non-admin users can read them without 403 errors.
 * Must be executed by a Workspace Admin (e.g., via Purge Cache or a time-driven trigger).
 * 
 * @param {Array<string>} ignoredGroupEmails - Array of group email strings to expand.
 * @param {GoogleAppsScript.Properties.Properties} targetProperties - The caller's PropertiesService.getScriptProperties().
 * @param {string} [propertyKey="SYNCED_IGNORED_GROUP_MEMBERS"] - The property key to store the JSON array under.
 * @returns {Array<string>} The deduplicated list of synced member emails (lowercased).
 **************************************************************************************************/
function syncIgnoredGroupsToProperties(ignoredGroupEmails, targetProperties, propertyKey) {
  const groupList = ignoredGroupEmails || [];
  const key = propertyKey || "SYNCED_IGNORED_GROUP_MEMBERS";

  if (!targetProperties) {
    throw new Error("DocKit.syncIgnoredGroupsToProperties requires targetProperties (PropertiesService.getScriptProperties()).");
  }

  if (groupList.length === 0) {
    targetProperties.setProperty(key, JSON.stringify([]));
    console.log("DocKit: No ignored groups configured. Saved empty array to " + key + ".");
    return [];
  }

  console.log("DocKit: Syncing " + groupList.length + " ignored group(s) via Admin Directory API...");
  const expandedEmails = [];

  for (let i = 0; i < groupList.length; i++) {
    const groupEmail = groupList[i].toLowerCase().trim();
    if (!groupEmail) continue;

    let pageToken;
    do {
      const response = AdminDirectory.Members.list(groupEmail, {
        pageToken: pageToken,
        maxResults: 200
      });

      if (response.members && response.members.length > 0) {
        response.members.forEach(function(member) {
          if (member.email) {
            expandedEmails.push(member.email.toLowerCase().trim());
          }
        });
      }
      pageToken = response.nextPageToken;
    } while (pageToken);

    console.log("DocKit: Expanded group " + groupEmail + " (running total: " + expandedEmails.length + " member(s)).");
  }

  const uniqueEmails = Array.from(new Set(expandedEmails));
  targetProperties.setProperty(key, JSON.stringify(uniqueEmails));
  console.log("DocKit: Saved " + uniqueEmails.length + " unique ignored group member(s) to ScriptProperties['" + key + "'].");
  return uniqueEmails;
}

/***************************************************************************************************
 * Combines base ignored emails with pre-synced group member emails stored in ScriptProperties.
 * Never calls AdminDirectory directly so non-admin users can run permission checks cleanly.
 * 
 * @param {Array<string>} baseIgnoredEmails - Array of individual email strings to ignore.
 * @param {Array<string>|string} storedGroupMembers - Array or JSON string of synced member emails from ScriptProperties.
 * @returns {Array<string>} A combined, deduplicated array of all ignored emails (lowercased).
 **************************************************************************************************/
function getExpandedIgnoredEmails(baseIgnoredEmails, storedGroupMembers) {
  const baseList = Array.isArray(baseIgnoredEmails) ? baseIgnoredEmails : [];
  let groupMembers = [];

  if (Array.isArray(storedGroupMembers)) {
    groupMembers = storedGroupMembers;
  } else if (typeof storedGroupMembers === "string" && storedGroupMembers.trim() !== "") {
    try {
      const parsed = JSON.parse(storedGroupMembers);
      if (Array.isArray(parsed)) {
        groupMembers = parsed;
      }
    } catch (e) {
      console.warn("DocKit: Could not parse storedGroupMembers JSON: " + e.message);
    }
  }

  const combined = baseList
    .concat(groupMembers)
    .filter(function(e) { return typeof e === "string" && e.trim() !== ""; })
    .map(function(e) { return e.toLowerCase().trim(); });

  const uniqueCombined = Array.from(new Set(combined));
  console.log("DocKit: Resolved " + uniqueCombined.length + " total ignored email(s) (" + baseList.length + " base, " + groupMembers.length + " synced group members).");
  return uniqueCombined;
}
