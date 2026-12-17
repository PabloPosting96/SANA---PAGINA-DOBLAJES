import { useState } from 'react';
import { CurrencyCode, PackageItem, PublicConfig, VoiceDemo } from '../types';
import Navbar from '../components/Navbar';
import Hero from '../components/Hero';
import VoiceDemos from '../components/VoiceDemos';
import PackagesSection from '../components/PackagesSection';
import OrderCalculator from '../components/OrderCalculator';
import HowItWorks from '../components/HowItWorks';
import Footer from '../components/Footer';

interface HomePageProps {
  config: PublicConfig;
  demos: VoiceDemo[];
  currency: CurrencyCode;
  onCurrencyChange: (c: CurrencyCode) => void;
}

export default function HomePage({
  config,
  demos,
  currency,
  onCurrencyChange,
}: HomePageProps) {
  const [mode, setMode] = useState<'package' | 'custom'>('package');
  const [selectedPackageId, setSelectedPackageId] = useState<string>('escena');

  const handleSelectPackage = (pkg: PackageItem) => {
    if (pkg.id === 'libre') {
      setMode('custom');
      setSelectedPackageId('libre');
    } else {
      setMode('package');
      setSelectedPackageId(pkg.id);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        currency={currency}
        onCurrencyChange={onCurrencyChange}
        commissionStatus={config.commissionStatus}
      />
      <main className="flex-1">
        <Hero commissionStatus={config.commissionStatus} />
        <VoiceDemos demos={demos} />
        <PackagesSection
          packages={config.packages}
          currency={currency}
          rates={config.exchangeRates}
          selectedPackageId={mode === 'custom' ? 'libre' : selectedPackageId}
          onSelectPackage={handleSelectPackage}
        />
        <OrderCalculator
          config={config}
          currency={currency}
          mode={mode}
          selectedPackageId={selectedPackageId}
          onModeChange={setMode}
          onPackageChange={setSelectedPackageId}
        />
        <HowItWorks />
      </main>
      <Footer socials={config.socials} />
    </div>
  );
}
