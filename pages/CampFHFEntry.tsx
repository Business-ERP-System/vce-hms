import React from 'react';
import CampMISPanel from './CampMISPanel';
import { useData } from '../contexts/DataContext';

const CampFHFEntry: React.FC = () => {
  const { campaigns, patients } = useData();
  return <CampMISPanel campaigns={campaigns} patients={patients} view="entry" />;
};

export default CampFHFEntry;
