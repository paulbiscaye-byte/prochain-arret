import './StationPlate.css';

interface StationPlateProps {
  /** Nom de la station, tel qu'il est dans les données. */
  name: string;
}

/** Plaque émaillée des quais : titre d'une question qui porte sur une station. */
export function StationPlate({ name }: StationPlateProps) {
  return <p className="station-plate">{name}</p>;
}
