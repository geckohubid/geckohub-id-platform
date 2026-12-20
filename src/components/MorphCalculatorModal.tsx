import React, { useState } from 'react';
import { X, Dna, RefreshCw, Info, Sparkles, ChevronRight } from 'lucide-react';
import { 
  LEOPARD_GECKO_GENES, 
  AFT_GENES, 
  CRESTED_GENES, 
  calculateOffspring, 
  calculateAFTOffspring, 
  calculateCrestedOffspring, 
  CalculationResult,
  SpeciesType 
} from '../utils/morphCalculator';

interface MorphCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MorphCalculatorModal: React.FC<MorphCalculatorModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [selectedSpecies, setSelectedSpecies] = useState<SpeciesType>('leopard');
  
  // Genes state for each species
  const [leopardSire, setLeopardSire] = useState<{ [key: string]: 'visual' | 'het' | 'none' }>({
    mack_snow: 'visual',
    tremper_albino: 'visual'
  });
  const [leopardDam, setLeopardDam] = useState<{ [key: string]: 'visual' | 'het' | 'none' }>({
    mack_snow: 'visual',
    tremper_albino: 'het'
  });

  const [aftSire, setAftSire] = useState<{ [key: string]: 'visual' | 'het' | 'none' }>({
    whiteout: 'visual',
    oreo: 'visual'
  });
  const [aftDam, setAftDam] = useState<{ [key: string]: 'visual' | 'het' | 'none' }>({
    oreo: 'visual'
  });

  const [crestedSire, setCrestedSire] = useState<{ [key: string]: 'visual' | 'het' | 'none' }>({
    lilly_white: 'visual'
  });
  const [crestedDam, setCrestedDam] = useState<{ [key: string]: 'visual' | 'het' | 'none' }>({
    cappuccino: 'visual'
  });

  if (!isOpen) return null;

  // Active genes list and calculation based on selected species
  const activeGenes = 
    selectedSpecies === 'leopard' 
      ? LEOPARD_GECKO_GENES 
      : selectedSpecies === 'aft' 
      ? AFT_GENES 
      : CRESTED_GENES;

  const currentSire = 
    selectedSpecies === 'leopard' 
      ? leopardSire 
      : selectedSpecies === 'aft' 
      ? aftSire 
      : crestedSire;

  const currentDam = 
    selectedSpecies === 'leopard' 
      ? leopardDam 
      : selectedSpecies === 'aft' 
      ? aftDam 
      : crestedDam;

  const results: CalculationResult[] = 
    selectedSpecies === 'leopard'
      ? calculateOffspring(leopardSire, leopardDam)
      : selectedSpecies === 'aft'
      ? calculateAFTOffspring(aftSire, aftDam)
      : calculateCrestedOffspring(crestedSire, crestedDam);

  const handleGeneChange = (
    parent: 'sire' | 'dam',
    geneId: string,
    value: 'visual' | 'het' | 'none'
  ) => {
    if (selectedSpecies === 'leopard') {
      if (parent === 'sire') {
        setLeopardSire(prev => ({ ...prev, [geneId]: value }));
      } else {
        setLeopardDam(prev => ({ ...prev, [geneId]: value }));
      }
    } else if (selectedSpecies === 'aft') {
      if (parent === 'sire') {
        setAftSire(prev => ({ ...prev, [geneId]: value }));
      } else {
        setAftDam(prev => ({ ...prev, [geneId]: value }));
      }
    } else {
      if (parent === 'sire') {
        setCrestedSire(prev => ({ ...prev, [geneId]: value }));
      } else {
        setCrestedDam(prev => ({ ...prev, [geneId]: value }));
      }
    }
  };

  const applyPreset = (presetName: string) => {
    if (selectedSpecies === 'leopard') {
      if (presetName === 'super_snow') {
        setLeopardSire({ mack_snow: 'visual' });
        setLeopardDam({ mack_snow: 'visual' });
      } else if (presetName === 'raptors') {
        setLeopardSire({ tremper_albino: 'visual', eclipse: 'visual' });
        setLeopardDam({ tremper_albino: 'visual', eclipse: 'visual' });
      } else if (presetName === 'black_night') {
        setLeopardSire({ black_night: 'visual' });
        setLeopardDam({ black_night: 'visual' });
      } else if (presetName === 'het_carrier') {
        setLeopardSire({ tremper_albino: 'visual' });
        setLeopardDam({ tremper_albino: 'none' });
      }
    } else if (selectedSpecies === 'aft') {
      if (presetName === 'whiteout_oreo') {
        setAftSire({ whiteout: 'visual', oreo: 'visual' });
        setAftDam({ oreo: 'visual' });
      } else if (presetName === 'pure_oreo') {
        setAftSire({ oreo: 'visual' });
        setAftDam({ oreo: 'visual' });
      } else if (presetName === 'zulu_cross') {
        setAftSire({ zulu: 'visual' });
        setAftDam({ zulu: 'het' });
      } else if (presetName === 'caramel') {
        setAftSire({ caramel_albino: 'visual' });
        setAftDam({ caramel_albino: 'visual' });
      }
    } else if (selectedSpecies === 'crested') {
      if (presetName === 'frappuccino') {
        setCrestedSire({ lilly_white: 'visual' });
        setCrestedDam({ cappuccino: 'visual' });
      } else if (presetName === 'lilly_white') {
        setCrestedSire({ lilly_white: 'visual' });
        setCrestedDam({});
      } else if (presetName === 'axanthic') {
        setCrestedSire({ axanthic_crestie: 'visual' });
        setCrestedDam({ axanthic_crestie: 'visual' });
      } else if (presetName === 'super_dalmatian') {
        setCrestedSire({ super_dalmatian: 'visual', pinstripe: 'visual' });
        setCrestedDam({ super_dalmatian: 'visual' });
      }
    }
  };

  const resetAll = () => {
    if (selectedSpecies === 'leopard') {
      setLeopardSire({});
      setLeopardDam({});
    } else if (selectedSpecies === 'aft') {
      setAftSire({});
      setAftDam({});
    } else {
      setCrestedSire({});
      setCrestedDam({});
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div 
        className="relative w-full max-w-4xl bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl my-auto animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-neutral-800 flex items-center justify-between bg-neutral-950">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center">
              <Dna className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <span>Kalkulator Morph Gecko</span>
              </h2>
              <p className="text-xs text-neutral-400">
                Prediksi persentase anakan berdasarkan gen Sire (jantan) &amp; Dam (betina)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup"
            className="p-2 rounded-full bg-neutral-900 text-neutral-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Preset Bar */}
        <div className="px-5 py-3 bg-neutral-950/60 border-b border-neutral-800/80 flex items-center gap-2 overflow-x-auto text-xs">
          <span className="text-neutral-500 whitespace-nowrap font-medium">Preset Cepat:</span>
          {selectedSpecies === 'leopard' && (
            <>
              <button
                onClick={() => applyPreset('super_snow')}
                className="px-2.5 py-1 bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 rounded whitespace-nowrap border border-emerald-700/60 transition-colors cursor-pointer"
              >
                Snow x Snow (Super Snow 25%)
              </button>
              <button
                onClick={() => applyPreset('raptors')}
                className="px-2.5 py-1 bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 rounded whitespace-nowrap border border-emerald-700/60 transition-colors cursor-pointer"
              >
                Tremper Eclipse (RAPTOR)
              </button>
              <button
                onClick={() => applyPreset('black_night')}
                className="px-2.5 py-1 bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 rounded whitespace-nowrap border border-emerald-700/60 transition-colors cursor-pointer"
              >
                Black Night Pure Cross
              </button>
              <button
                onClick={() => applyPreset('het_carrier')}
                className="px-2.5 py-1 bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 rounded whitespace-nowrap border border-emerald-700/60 transition-colors cursor-pointer"
              >
                Albino x Normal (100% Het)
              </button>
            </>
          )}

          {selectedSpecies === 'aft' && (
            <>
              <button
                onClick={() => applyPreset('whiteout_oreo')}
                className="px-2.5 py-1 bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 rounded whitespace-nowrap border border-emerald-700/60 transition-colors cursor-pointer"
              >
                Whiteout x Oreo (Whiteout Oreo)
              </button>
              <button
                onClick={() => applyPreset('pure_oreo')}
                className="px-2.5 py-1 bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 rounded whitespace-nowrap border border-emerald-700/60 transition-colors cursor-pointer"
              >
                Pure Oreo x Oreo (100%)
              </button>
              <button
                onClick={() => applyPreset('zulu_cross')}
                className="px-2.5 py-1 bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 rounded whitespace-nowrap border border-emerald-700/60 transition-colors cursor-pointer"
              >
                Zulu Visual x Het Zulu
              </button>
              <button
                onClick={() => applyPreset('caramel')}
                className="px-2.5 py-1 bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 rounded whitespace-nowrap border border-emerald-700/60 transition-colors cursor-pointer"
              >
                Caramel Albino Homozygous
              </button>
            </>
          )}

          {selectedSpecies === 'crested' && (
            <>
              <button
                onClick={() => applyPreset('frappuccino')}
                className="px-2.5 py-1 bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 rounded whitespace-nowrap border border-emerald-700/60 transition-colors cursor-pointer"
              >
                Lilly White x Cappuccino (Frappuccino)
              </button>
              <button
                onClick={() => applyPreset('lilly_white')}
                className="px-2.5 py-1 bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 rounded whitespace-nowrap border border-emerald-700/60 transition-colors cursor-pointer"
              >
                Lilly White x Normal (50%)
              </button>
              <button
                onClick={() => applyPreset('axanthic')}
                className="px-2.5 py-1 bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 rounded whitespace-nowrap border border-emerald-700/60 transition-colors cursor-pointer"
              >
                Axanthic Pure (100% Visual)
              </button>
              <button
                onClick={() => applyPreset('super_dalmatian')}
                className="px-2.5 py-1 bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 rounded whitespace-nowrap border border-emerald-700/60 transition-colors cursor-pointer"
              >
                Super Dalmatian + Pinstripe
              </button>
            </>
          )}

          <button
            onClick={resetAll}
            className="px-2.5 py-1 text-emerald-400 hover:text-rose-400 flex items-center gap-1 ml-auto whitespace-nowrap transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>

        <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 max-h-[75vh] overflow-y-auto">
          {/* Sire (Pejantan) */}
          <div className="lg:col-span-4 bg-neutral-950/60 border border-neutral-800 rounded-xl p-4">
            {/* Added exact "Leopard Gecko" title tag in red box location above Sire */}
            <div className="mb-3 pb-2.5 border-b border-neutral-800/80 flex items-center justify-between">
              <span className="text-xs font-bold text-white tracking-wide">
                {selectedSpecies === 'leopard' ? 'Leopard Gecko' : selectedSpecies === 'aft' ? 'African Fat Tail (AFT)' : 'Crested Gecko'}
              </span>
            </div>

            <h3 className="text-sm font-bold text-emerald-400 mb-3 flex items-center justify-between">
              <span>Pejantan (Sire)</span>
              <span className="text-xs text-neutral-500">♂ Male</span>
            </h3>
            <div className="space-y-3">
              {activeGenes.map((gene) => {
                const currentVal = currentSire[gene.id] || 'none';
                return (
                  <div key={gene.id} className="text-xs pb-2 border-b border-neutral-850">
                    <div className="font-medium text-neutral-200 mb-1">{gene.name}</div>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => handleGeneChange('sire', gene.id, 'none')}
                        className={`flex-1 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                          currentVal === 'none' ? 'bg-neutral-800 text-white font-semibold' : 'text-neutral-500 hover:text-neutral-300'
                        }`}
                      >
                        None
                      </button>
                      <button
                        onClick={() => handleGeneChange('sire', gene.id, 'visual')}
                        className={`flex-1 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                          currentVal === 'visual' ? 'bg-emerald-500 text-neutral-950 font-bold' : 'bg-neutral-900 text-neutral-300 hover:bg-neutral-800'
                        }`}
                      >
                        Visual
                      </button>
                      {gene.type === 'recessive' && (
                        <button
                          onClick={() => handleGeneChange('sire', gene.id, 'het')}
                          className={`flex-1 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                            currentVal === 'het' ? 'bg-emerald-700 text-white font-bold' : 'bg-neutral-900 text-neutral-300 hover:bg-neutral-800'
                          }`}
                        >
                          Het
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Dam (Betina) */}
          <div className="lg:col-span-4 bg-neutral-950/60 border border-neutral-800 rounded-xl p-4">
            <div className="mb-3 pb-2.5 border-b border-neutral-800/80 flex items-center justify-between">
              <span className="text-xs font-bold text-white tracking-wide">
                {selectedSpecies === 'leopard' ? 'Leopard Gecko' : selectedSpecies === 'aft' ? 'African Fat Tail (AFT)' : 'Crested Gecko'}
              </span>
            </div>

            <h3 className="text-sm font-bold text-emerald-400 mb-3 flex items-center justify-between">
              <span>Betina (Dam)</span>
              <span className="text-xs text-neutral-500">♀ Female</span>
            </h3>
            <div className="space-y-3">
              {activeGenes.map((gene) => {
                const currentVal = currentDam[gene.id] || 'none';
                return (
                  <div key={gene.id} className="text-xs pb-2 border-b border-neutral-850">
                    <div className="font-medium text-neutral-200 mb-1">{gene.name}</div>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => handleGeneChange('dam', gene.id, 'none')}
                        className={`flex-1 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                          currentVal === 'none' ? 'bg-neutral-800 text-white font-semibold' : 'text-neutral-500 hover:text-neutral-300'
                        }`}
                      >
                        None
                      </button>
                      <button
                        onClick={() => handleGeneChange('dam', gene.id, 'visual')}
                        className={`flex-1 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                          currentVal === 'visual' ? 'bg-emerald-500 text-neutral-950 font-bold' : 'bg-neutral-900 text-neutral-300 hover:bg-neutral-800'
                        }`}
                      >
                        Visual
                      </button>
                      {gene.type === 'recessive' && (
                        <button
                          onClick={() => handleGeneChange('dam', gene.id, 'het')}
                          className={`flex-1 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                            currentVal === 'het' ? 'bg-emerald-700 text-white font-bold' : 'bg-neutral-900 text-neutral-300 hover:bg-neutral-800'
                          }`}
                        >
                          Het
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Results Column */}
          <div className="lg:col-span-4 flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-bold text-emerald-400 mb-3 flex items-center">
                <span>Peluang Morph Anakan</span>
              </h3>

              <div className="space-y-3">
                {results.map((res, i) => (
                  <div key={i} className="p-3 bg-neutral-950 border border-neutral-800 rounded-xl">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-white line-clamp-1">{res.phenotype}</span>
                      <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                        {res.percentage}%
                      </span>
                    </div>
                    <div className="text-[11px] text-neutral-400 font-mono mb-1">{res.genotype}</div>
                    <p className="text-[11px] text-neutral-400 leading-normal">{res.notes}</p>
                  </div>
                ))}
              </div>

              {/* Added African Fat Tail & Crested Gecko Calculator buttons below the results */}
              <div className="mt-4 pt-3 border-t border-neutral-800/80 space-y-2">
                <div className="text-[11px] font-semibold text-neutral-400 px-1">
                  Kalkulator Genetik Lainnya:
                </div>

                {selectedSpecies !== 'leopard' && (
                  <button
                    onClick={() => setSelectedSpecies('leopard')}
                    className="w-full p-2.5 rounded-xl border border-neutral-800 bg-neutral-950 hover:bg-neutral-900/90 hover:border-emerald-500/40 text-left transition-all cursor-pointer flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                        <Dna className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white group-hover:text-emerald-300 transition-colors">
                          Kalkulator Genetik Leopard Gecko
                        </div>
                        <div className="text-[10px] text-neutral-400">
                          Tremper Albino, Mack Snow, Eclipse, Black Night
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-500 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all" />
                  </button>
                )}

                {selectedSpecies !== 'aft' && (
                  <button
                    onClick={() => setSelectedSpecies('aft')}
                    className="w-full p-2.5 rounded-xl border border-neutral-800 bg-neutral-950 hover:bg-neutral-900/90 hover:border-emerald-500/40 text-left transition-all cursor-pointer flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center">
                        <Dna className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white group-hover:text-emerald-300 transition-colors">
                          Kalkulator genetik African Fat Tail (AFT)
                        </div>
                        <div className="text-[10px] text-neutral-400">
                          Oreo, Whiteout, Zulu, Patternless, Caramel
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-500 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all" />
                  </button>
                )}

                {selectedSpecies !== 'crested' && (
                  <button
                    onClick={() => setSelectedSpecies('crested')}
                    className="w-full p-2.5 rounded-xl border border-neutral-800 bg-neutral-950 hover:bg-neutral-900/90 hover:border-emerald-500/40 text-left transition-all cursor-pointer flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-cyan-500/15 text-cyan-400 flex items-center justify-center">
                        <Dna className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white group-hover:text-emerald-300 transition-colors">
                          Kalkulator Crested Gecko
                        </div>
                        <div className="text-[10px] text-neutral-400">
                          Lilly White, Axanthic, Cappuccino, Frappuccino
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-500 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
