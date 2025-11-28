#!/usr/bin/env node
/*
  Simple E2E smoke test script (Node 18+/24+).

  Usage:
    SMOKE_JWT=<your-jwt> node scripts/e2e-smoke-test.js

  Or pass token as first arg:
    node scripts/e2e-smoke-test.js <JWT>

  The script will:
  1) POST /api/properties to create a property
  2) Optionally upload a small file as media (if UPLOAD_FILE env provided)

*/

import fs from 'fs';
import path from 'path';
import FormData from 'form-data';
import axios from 'axios';

const BASE_URL = process.env.BASE_URL || 'http://localhost:5001';
const token = process.env.SMOKE_JWT || process.argv[2];
if (!token) {
  console.error('ERROR: no JWT found. Set SMOKE_JWT or pass token as first arg.');
  process.exit(1);
}

const uploadFile = process.env.UPLOAD_FILE; // optional: absolute or relative path

async function main() {
  try {
    const propertyPayload = {
      title: 'E2E test property',
      description: 'Automated smoke test',
      houseNumber: '100',
      address: {
        street: 'Smoke Test Lane',
        city: 'Testville',
        region: 'TestRegion',
        postalCode: '12345',
        country: 'Testland'
      },
      longitude: '77.59',
      latitude: '12.97',
      rentPrice: 1,
      propertyType: 'apartment',
      bedrooms: 1,
      bathrooms: 1,
      totalRooms: 1,
      genderPreference: 'both',
      vegetarianPreference: 'both'
    };

    console.log('[1/2] Creating property...');
    const createResp = await fetch(`${BASE_URL}/api/properties`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(propertyPayload)
    });

    const createJson = await createResp.json();
    if (!createResp.ok) {
      console.error('Create property failed:', createResp.status, createJson);
      process.exit(1);
    }

    console.log('Property created successfully. id=', createJson.property?._id || createJson.propertyId || createJson._id);
    const propId = createJson.property?._id || createJson.propertyId || createJson._id;

    if (!propId) {
      console.error('Could not find property id in response');
      process.exit(1);
    }

    if (uploadFile) {
      console.log('[2/2] Uploading file:', uploadFile);
      const absPath = path.isAbsolute(uploadFile) ? uploadFile : path.join(process.cwd(), uploadFile);
      if (!fs.existsSync(absPath)) {
        console.error('Upload file not found:', absPath);
        process.exit(1);
      }

      const form = new FormData();
      form.append('media', fs.createReadStream(absPath));

      // form-data needs its own headers for content-type/boundary
      const formHeaders = form.getHeaders();
      // Some servers expect Content-Length. Calculate and include it (form-data exposes getLength)
      let contentLength;
      try {
        contentLength = await new Promise((resolve, reject) => form.getLength((err, len) => err ? reject(err) : resolve(len)));
      } catch (e) {
        // If we can't calculate length, continue without it — fetch may stream without length
        contentLength = undefined;
      }
      // Use axios for multipart upload — axios properly streams with form-data
      let uploadResp;
      try {
        uploadResp = await axios.post(
          `${BASE_URL}/api/upload/property-media/${propId}`,
          form,
          {
            headers: { Authorization: `Bearer ${token}`, ...formHeaders },
            maxContentLength: Infinity,
            maxBodyLength: Infinity
          }
        );
      } catch (err) {
        // Normalize axios error shape
        if (err.response) {
          uploadResp = err.response;
        } else {
          throw err;
        }
      }

      // If using axios, the response shape differs; normalize
      const axiosStatus = uploadResp.status;
      const axiosData = uploadResp.data;

      if (axiosStatus < 200 || axiosStatus >= 300) {
        console.error('Upload failed:', axiosStatus, axiosData);
        process.exit(1);
      }

      console.log('Upload response:', axiosData);

      // uploadResp handled above for axios responses; continue
    }

    console.log('\n✅ Smoke test passed — property created (and file uploaded if provided)');
  } catch (err) {
    console.error('Smoke test error:', err);
    process.exit(1);
  }
}

main();
