import React from 'react';
import CampMISPanel from './CampMISPanel';
import { useData } from '../contexts/DataContext';

const CampMISReport: React.FC = () => {
  const { campaigns, patients } = useData();
  return <CampMISPanel campaigns={campaigns} patients={patients} view="report" />;
};

export default CampMISReport;
