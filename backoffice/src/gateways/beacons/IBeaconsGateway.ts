import { IBeaconSearchResult } from "entities/IBeaconSearchResult";
import { IDeleteBeaconDto } from "entities/IDeleteBeaconDto";
import { BeaconRowData } from "../../components/BeaconsTable";
import { IBeacon } from "../../entities/IBeacon";
import { AxiosResponse } from "axios";

export type GetAllBeaconsFilters = Partial<
  Pick<
    BeaconRowData,
    | "beaconStatus"
    | "hexId"
    | "ownerName"
    | "useActivities"
    | "cospasSarsatNumber"
    | "manufacturerSerialNumber"
  >
>;

export type GetAllBeaconsSort = [keyof BeaconRowData, "asc" | "desc"] | null;

export interface BeaconSearchPage {
  content: any[];
  totalElements: number;
  totalPages: number;
  number: number;
}

export interface IBeaconsGateway {
  findBeaconsByTerm: (term: string, page?: number) => Promise<BeaconSearchPage>;
  getAllBeacons: (
    term: string,
    filters: GetAllBeaconsFilters,
    page: number,
    pageSize: number,
    sort: GetAllBeaconsSort,
  ) => Promise<IBeaconSearchResult>;
  getBeacon: (id: string) => Promise<IBeacon>;
  updateBeacon: (
    beaconId: string,
    updatedFields: Partial<IBeacon>,
  ) => Promise<IBeacon>;
  deleteBeacon: (deleteBeaconDto: IDeleteBeaconDto) => Promise<AxiosResponse>;
}
