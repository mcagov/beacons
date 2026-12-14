import {
  Alert,
  Box,
  Pagination,
  Paper,
  TextField,
  Typography,
} from "@mui/material";
import { IBeaconsGateway } from "gateways/beacons/IBeaconsGateway";
import React, { useCallback, useEffect, useState } from "react";
import { PageContent } from "../components/layout/PageContent";
import { ResultCard } from "../components/search/result/ResultCard";
import { WhatCanISearchFor } from "../components/search/WhatCanISearchFor";
import { BeaconSearchResult } from "../entities/BeaconSearch";

function splitCsv(value: string | null | undefined): string[] {
  if (!value) return [];
  return value.split(", ").filter(Boolean);
}

function toBeaconSearchResult(item: any): BeaconSearchResult {
  return {
    _id: item.id,
    hexId: item.hexId ?? null,
    isLegacy: item.legacy ?? item.beaconType === "LEGACY_BEACON",
    beaconStatus: item.beaconStatus,
    cospasSarsatNumber: item.cospasSarsatNumber ?? null,
    createdDate: new Date(item.createdDate),
    lastModifiedDate: new Date(item.lastModifiedDate),
    referenceNumber: null,
    vesselNames: splitCsv(item.vesselNames),
    vesselMmsiNumbers: splitCsv(item.vesselMmsiNumbers),
    vesselCallsigns: splitCsv(item.vesselCallsigns),
    aircraftRegistrationMarks: splitCsv(item.registrationMarks),
    aircraft24bitHexAddresses: splitCsv(item.aircraft24bitHexAddresses),
    beaconOwner: null,
    beaconUses: splitCsv(item.useEnvironments).map((e) => ({
      environment: e,
      activity: null,
      callsign: null,
      purpose: null,
      vesselName: null,
      aircraftRegistrationMark: null,
      mmsi: null,
    })),
  };
}

function useBeaconSearch(
  term: string,
  page: number,
  beaconsGateway: IBeaconsGateway,
): {
  results: BeaconSearchResult[];
  totalElements: number;
  totalPages: number;
  error: string | null;
} {
  const [results, setResults] = useState<BeaconSearchResult[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!term.trim()) {
      setResults([]);
      setTotalElements(0);
      setTotalPages(0);
      setError(null);
      return;
    }
    beaconsGateway
      .findBeaconsByTerm(term, page)
      .then((data) => {
        setResults((data.content ?? []).map(toBeaconSearchResult));
        setTotalElements(data.totalElements ?? 0);
        setTotalPages(data.totalPages ?? 0);
        setError(null);
      })
      .catch((e) => setError(String(e)));
  }, [term, page, beaconsGateway]);

  return { results, totalElements, totalPages, error };
}

export function DefaultSearchView({
  beaconsGateway,
}: {
  beaconsGateway: IBeaconsGateway;
}): JSX.Element {
  const [inputValue, setInputValue] = useState("");
  const [debouncedTerm, setDebouncedTerm] = useState("");
  const [page, setPage] = useState(0);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
    setPage(0);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedTerm(inputValue), 300);
    return () => clearTimeout(timer);
  }, [inputValue]);

  const { results, totalElements, totalPages, error } = useBeaconSearch(
    debouncedTerm,
    page,
    beaconsGateway,
  );

  const from = totalElements === 0 ? 0 : page * 5 + 1;
  const to = Math.min((page + 1) * 5, totalElements);

  return (
    <div style={{ flexGrow: 1 }}>
      <PageContent>
        <Paper sx={{ p: 2 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 2 }}>
            <TextField
              fullWidth
              placeholder="Search"
              value={inputValue}
              onChange={handleChange}
              variant="outlined"
              size="small"
            />
            <WhatCanISearchFor />
          </Box>
          {error && <Alert severity="error">Search error: {error}</Alert>}
          {totalElements > 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              Showing {from} to {to} of {totalElements} results
            </Typography>
          )}
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(5, 1fr)",
              gap: 2.5,
            }}
          >
            {results.map((result) => (
              <ResultCard result={result} key={result._id} />
            ))}
          </Box>
          {totalPages > 1 && (
            <Box sx={{ display: "flex", justifyContent: "center", mt: 2 }}>
              <Pagination
                count={totalPages}
                page={page + 1}
                onChange={(_e, value) => setPage(value - 1)}
                color="primary"
              />
            </Box>
          )}
        </Paper>
      </PageContent>
    </div>
  );
}
