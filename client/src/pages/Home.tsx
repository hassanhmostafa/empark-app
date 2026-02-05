import { useState, useEffect, useMemo, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { 
  MapPin, 
  Filter, 
  Users, 
  Heart,
  Leaf,
  Umbrella,
  Volume2,
  Accessibility,
  Droplets,
  Star,
  User,
  Baby,
  PersonStanding,
  MessageSquare,
  Plus,
  Lightbulb,
  ChevronDown,
  ChevronUp
} from "lucide-react";
import MapView from "@/components/Map";

interface Park {
  id: number;
  name: string;
  city: string;
  location: string;
  coordinates: { lat: number; lng: number };
  features: {
    shade_coverage: number;
    noise_level: number;
    accessibility_score: number;
    greenery_density: number;
    water_features: boolean;
    sensory_friendly: number;
  };
  amenities: string[];
  hours: string;
  entry_fee: string;
  description: string;
  best_for: string[];
  elderly_friendly: boolean;
  child_friendly: boolean;
  wheelchair_accessible: boolean;
  quiet_zones: boolean;
  crowd_level: string;
  reviews: Array<{
    user: string;
    rating?: number;
    comment: string;
  }>;
}

export default function Home() {
  const [parks, setParks] = useState<Park[]>([]);
  const [selectedPark, setSelectedPark] = useState<Park | null>(null);
  const [filters, setFilters] = useState({
    shade: false,
    quiet: false,
    accessible: false,
    greenery: false,
    waterfront: false,
    sensory: false,
  });
  const [showFilters, setShowFilters] = useState(false);
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newFeedback, setNewFeedback] = useState({ name: '', rating: 5, comment: '' });
  const [userReviews, setUserReviews] = useState<{[key: number]: any[]}>({});
  const [showRecommendations, setShowRecommendations] = useState(false);

  // Load parks data - filter to show only Riyadh parks for demo
  useEffect(() => {
    fetch(`/parks-data.json?v=${Date.now()}`)
      .then(res => res.json())
      .then(data => {
        // Filter to show only Riyadh parks for focused demonstration
        const riyadhParks = data.filter((park: Park) => park.city === 'Riyadh');
        setParks(riyadhParks);
      })
      .catch(err => console.error('Failed to load parks:', err));
  }, []);

  // Reset recommendations to collapsed when switching parks
  useEffect(() => {
    setShowRecommendations(false);
  }, [selectedPark]);

  // Generate improvement recommendations based on comfort score and features
  const generateRecommendations = (park: Park) => {
    const recommendations = [];
    // Calculate comfort score from features
    const score = Math.round(
      (park.features.shade_coverage + 
       (100 - park.features.noise_level) + 
       park.features.accessibility_score + 
       park.features.greenery_density + 
       park.features.sensory_friendly) / 5
    );
    
    // High priority (score < 75)
    if (score < 75) {
      if (park.features.shade_coverage < 70) {
        recommendations.push({
          priority: 'High',
          category: 'Shade & Cooling',
          suggestion: 'Install 8-10 shade structures or plant fast-growing trees',
          impact: '+12 points',
          details: 'Mentioned in community feedback as a key need for elderly and families'
        });
      }
      if (park.features.accessibility_score < 85) {
        recommendations.push({
          priority: 'High',
          category: 'Accessibility',
          suggestion: 'Add wheelchair-accessible pathways and ramps',
          impact: '+8 points',
          details: 'Critical for inclusive access per Vision 2030 goals'
        });
      }
    }
    
    // Medium priority (score 75-85)
    if (score < 85) {
      recommendations.push({
        priority: 'Medium',
        category: 'Surface & Pathways',
        suggestion: 'Replace dark pavement with light-colored materials',
        impact: '+5 points',
        details: 'Reduces heat absorption and improves comfort in hot weather'
      });
      if (park.features.greenery_density < 70) {
        recommendations.push({
          priority: 'Medium',
          category: 'Greenery',
          suggestion: 'Increase grass coverage by 30% and add native plants',
          impact: '+6 points',
          details: 'Enhances cooling effect and improves air quality'
        });
      }
    }
    
    // Low priority (score 85+)
    if (score >= 75) {
      recommendations.push({
        priority: 'Low',
        category: 'Amenities',
        suggestion: 'Add water fountains and misting stations',
        impact: '+3 points',
        details: 'Enhances visitor comfort during peak hours'
      });
    }
    
    return recommendations;
  };

  // Filter parks based on selected criteria (memoized to prevent unnecessary re-renders)
  const filteredParks = useMemo(() => {
    return parks.filter(park => {
      if (!filters.shade && !filters.quiet && !filters.accessible && 
          !filters.greenery && !filters.waterfront && !filters.sensory) {
        return true; // Show all if no filters
      }
      
      let matches = true;
      if (filters.shade) matches = matches && park.features.shade_coverage >= 70;
      if (filters.quiet) matches = matches && park.features.noise_level <= 30;
      if (filters.accessible) matches = matches && park.wheelchair_accessible;
      if (filters.greenery) matches = matches && park.features.greenery_density >= 70;
      if (filters.waterfront) matches = matches && park.features.water_features;
      if (filters.sensory) matches = matches && park.features.sensory_friendly >= 75;
      
      return matches;
    });
  }, [parks, filters]);

  // Update markers when filters or map changes
  useEffect(() => {
    if (!map || filteredParks.length === 0) return;
    
    // Clear existing markers
    markersRef.current.forEach(marker => marker.setMap(null));
    markersRef.current = [];
    
    // Create new markers for filtered parks
    const newMarkers = filteredParks.map(park => {
      const marker = new window.google.maps.Marker({
        position: park.coordinates,
        map: map,
        title: park.name,
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 10,
          fillColor: getMarkerColor(park),
          fillOpacity: 1,
          strokeColor: '#1B5E20',
          strokeWeight: 2,
        },
      });

      marker.addListener('click', () => {
        setSelectedPark(park);
        map.panTo(park.coordinates);
      });

      return marker;
    });

    markersRef.current = newMarkers;

    // Fit bounds to show all parks (only on initial load)
    if (newMarkers.length > 0 && markersRef.current.length === newMarkers.length) {
      const bounds = new window.google.maps.LatLngBounds();
      filteredParks.forEach(park => bounds.extend(park.coordinates));
      map.fitBounds(bounds);
    }
  }, [map, filteredParks]);

  // Initialize map
  const handleMapReady = (mapInstance: google.maps.Map) => {
    setMap(mapInstance);
  };

  // Get marker color based on park comfort score
  const getMarkerColor = (park: Park) => {
    const avgScore = (
      park.features.shade_coverage +
      (100 - park.features.noise_level) +
      park.features.accessibility_score +
      park.features.greenery_density +
      park.features.sensory_friendly
    ) / 5;

    if (avgScore >= 75) return '#1B5E20'; // Green - high comfort
    if (avgScore >= 60) return '#FFB74D'; // Amber - moderate comfort
    return '#4FC3F7'; // Blue - needs improvement
  };

  const getComfortScore = (park: Park) => {
    return Math.round((
      park.features.shade_coverage +
      (100 - park.features.noise_level) +
      park.features.accessibility_score +
      park.features.greenery_density +
      park.features.sensory_friendly
    ) / 5);
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Hero Section */}
      <header className="bg-gradient-to-br from-primary/10 via-background to-accent/10 py-12 px-4 relative overflow-hidden">
        {/* Decorative background layers */}
        <div className="absolute top-0 left-0 w-64 h-64 bg-accent/10 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2" />
        <div className="absolute bottom-0 right-0 w-64 h-64 bg-primary/10 rounded-full blur-3xl translate-x-1/2 translate-y-1/2" />
        
        <div className="container max-w-6xl mx-auto relative z-10">
          <div className="text-center mb-8">
            <h1 className="text-5xl font-bold text-primary mb-4">
              Empark
            </h1>
            <p className="text-2xl text-foreground/80 mb-2">
              Where Empathy Meets Parks
            </p>
            <p className="text-lg text-foreground/70 max-w-2xl mx-auto">
              Find parks for <span className="font-bold">everyone's wellbeing</span> — children, elderly, families, individuals. All ages, all abilities.
            </p>
          </div>

          {/* User Icons */}
          <div className="flex justify-center gap-8 mb-8 flex-wrap">
            <div className="flex flex-col items-center">
              <Baby className="w-8 h-8 text-accent mb-2" />
              <span className="text-sm text-foreground/70">Children</span>
            </div>
            <div className="flex flex-col items-center">
              <PersonStanding className="w-8 h-8 text-primary mb-2" />
              <span className="text-sm text-foreground/70">Elderly</span>
            </div>
            <div className="flex flex-col items-center">
              <Accessibility className="w-8 h-8 text-accent mb-2" />
              <span className="text-sm text-foreground/70">Accessible</span>
            </div>
            <div className="flex flex-col items-center">
              <Users className="w-8 h-8 text-primary mb-2" />
              <span className="text-sm text-foreground/70">Families</span>
            </div>
            <div className="flex flex-col items-center">
              <Heart className="w-8 h-8 text-accent mb-2" />
              <span className="text-sm text-foreground/70">Mental Health</span>
            </div>
          </div>

          {/* Filter Toggle */}
          <div className="flex justify-center">
            <Button 
              onClick={() => setShowFilters(!showFilters)}
              variant="default"
              size="lg"
              className="gap-2"
            >
              <Filter className="w-5 h-5" />
              {showFilters ? 'Hide Filters' : 'Find Your Perfect Park'}
            </Button>
          </div>

          {/* Filters */}
          {showFilters && (
            <div className="mt-6 bg-card/80 backdrop-blur-sm p-6 rounded-lg shadow-lg max-w-3xl mx-auto">
              <h3 className="text-lg font-semibold mb-4 text-card-foreground">What do you need?</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                <Button
                  variant={filters.shade ? "default" : "outline"}
                  onClick={() => setFilters({...filters, shade: !filters.shade})}
                  className="justify-start gap-2 min-h-[44px] text-sm sm:text-base"
                >
                  <Umbrella className="w-4 h-4" />
                  Shaded Areas
                </Button>
                <Button
                  variant={filters.quiet ? "default" : "outline"}
                  onClick={() => setFilters({...filters, quiet: !filters.quiet})}
                  className="justify-start gap-2 min-h-[44px] text-sm sm:text-base"
                >
                  <Volume2 className="w-4 h-4" />
                  Quiet Zones
                </Button>
                <Button
                  variant={filters.accessible ? "default" : "outline"}
                  onClick={() => setFilters({...filters, accessible: !filters.accessible})}
                  className="justify-start gap-2 min-h-[44px] text-sm sm:text-base"
                >
                  <Accessibility className="w-4 h-4" />
                  Wheelchair Access
                </Button>
                <Button
                  variant={filters.greenery ? "default" : "outline"}
                  onClick={() => setFilters({...filters, greenery: !filters.greenery})}
                  className="justify-start gap-2 min-h-[44px] text-sm sm:text-base"
                >
                  <Leaf className="w-4 h-4" />
                  Greenery
                </Button>
                <Button
                  variant={filters.waterfront ? "default" : "outline"}
                  onClick={() => setFilters({...filters, waterfront: !filters.waterfront})}
                  className="justify-start gap-2 min-h-[44px] text-sm sm:text-base"
                >
                  <Droplets className="w-4 h-4" />
                  Water Features
                </Button>
                <Button
                  variant={filters.sensory ? "default" : "outline"}
                  onClick={() => setFilters({...filters, sensory: !filters.sensory})}
                  className="justify-start gap-2 min-h-[44px] text-sm sm:text-base"
                >
                  <Heart className="w-4 h-4" />
                  Sensory-Friendly
                </Button>
              </div>
              <div className="mt-4 text-center text-sm text-muted-foreground">
                {filteredParks.length} park{filteredParks.length !== 1 ? 's' : ''} match your needs
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Map and Results Section */}
      <main className="flex-1 container max-w-7xl mx-auto py-8 px-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Map */}
          <div className="lg:col-span-2">
            <Card className="overflow-hidden h-[600px]">
              <MapView
                defaultCenter={{ lat: 24.7136, lng: 46.6753 }} // Riyadh center
                defaultZoom={10}
                onMapReady={handleMapReady}
              />
            </Card>
          </div>

          {/* Park List / Selected Park */}
          <div className="lg:col-span-1 space-y-4 max-h-[500px] md:max-h-[600px] overflow-y-scroll" style={{ WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain' }}>
            {selectedPark ? (
              <Card>
                <CardContent className="p-6">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => setSelectedPark(null)}
                    className="mb-4"
                  >
                    ← Back to list
                  </Button>
                  
                  <h2 className="text-2xl font-bold text-primary mb-2">{selectedPark.name}</h2>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                    <MapPin className="w-4 h-4" />
                    {selectedPark.location}, {selectedPark.city}
                  </div>

                  {/* Comfort Score */}
                  <div className="mb-4 p-4 bg-accent/10 rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-semibold">Comfort Score</span>
                      <span className="text-2xl font-bold text-primary">{getComfortScore(selectedPark)}/100</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div>Shade: {selectedPark.features.shade_coverage}%</div>
                      <div>Quiet: {100 - selectedPark.features.noise_level}%</div>
                      <div>Accessible: {selectedPark.features.accessibility_score}%</div>
                      <div>Greenery: {selectedPark.features.greenery_density}%</div>
                    </div>
                  </div>

                  <p className="text-sm mb-4">{selectedPark.description}</p>

                  {/* Features */}
                  <div className="mb-4">
                    <h3 className="font-semibold mb-2">Features</h3>
                    <div className="flex flex-wrap gap-2">
                      {selectedPark.elderly_friendly && (
                        <Badge variant="secondary">Elderly-Friendly</Badge>
                      )}
                      {selectedPark.child_friendly && (
                        <Badge variant="secondary">Child-Friendly</Badge>
                      )}
                      {selectedPark.wheelchair_accessible && (
                        <Badge variant="secondary">Wheelchair Access</Badge>
                      )}
                      {selectedPark.quiet_zones && (
                        <Badge variant="secondary">Quiet Zones</Badge>
                      )}
                    </div>
                  </div>

                  {/* Info */}
                  <div className="space-y-2 text-sm mb-4">
                    <div><strong>Hours:</strong> {selectedPark.hours}</div>
                    <div><strong>Entry:</strong> {selectedPark.entry_fee}</div>
                    <div><strong>Crowd Level:</strong> {selectedPark.crowd_level}</div>
                  </div>

                  {/* Reviews */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-semibold flex items-center gap-2">
                        <MessageSquare className="w-5 h-5" />
                        Community Feedback
                      </h3>
                      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                        <DialogTrigger asChild>
                          <Button size="sm" variant="outline" className="gap-1">
                            <Plus className="w-4 h-4" />
                            Add Your Feedback
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Share Your Experience</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4 mt-4">
                            <div>
                              <label className="text-sm font-medium mb-1 block">Your Name</label>
                              <Input 
                                placeholder="e.g., Sarah, 28" 
                                value={newFeedback.name}
                                onChange={(e) => setNewFeedback({...newFeedback, name: e.target.value})}
                              />
                            </div>
                            <div>
                              <label className="text-sm font-medium mb-1 block">Rating</label>
                              <div className="flex gap-2">
                                {[1, 2, 3, 4, 5].map((rating) => (
                                  <button
                                    key={rating}
                                    type="button"
                                    onClick={() => setNewFeedback({...newFeedback, rating})}
                                    className={`text-2xl ${rating <= newFeedback.rating ? 'text-accent' : 'text-muted'}`}
                                  >
                                    ★
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div>
                              <label className="text-sm font-medium mb-1 block">Your Feedback</label>
                              <Textarea 
                                placeholder="Share your experience at this park..."
                                value={newFeedback.comment}
                                onChange={(e) => setNewFeedback({...newFeedback, comment: e.target.value})}
                                rows={4}
                              />
                            </div>
                            <Button 
                              onClick={() => {
                                if (selectedPark && newFeedback.name && newFeedback.comment) {
                                  const review = {
                                    user: newFeedback.name,
                                    rating: newFeedback.rating,
                                    comment: newFeedback.comment
                                  };
                                  setUserReviews(prev => ({
                                    ...prev,
                                    [selectedPark.id]: [...(prev[selectedPark.id] || []), review]
                                  }));
                                  toast.success('Thank you for your feedback!');
                                  setNewFeedback({ name: '', rating: 5, comment: '' });
                                  setDialogOpen(false);
                                } else {
                                  toast.error('Please fill in all fields');
                                }
                              }}
                              className="w-full"
                            >
                              Submit Feedback
                            </Button>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </div>
                    <div className="space-y-3">
                      {/* User submitted reviews */}
                      {selectedPark && userReviews[selectedPark.id]?.map((review, idx) => (
                        <div key={`user-${idx}`} className="p-3 bg-accent/10 rounded-lg border-2 border-accent/30">
                          <div className="flex items-center gap-2 mb-1">
                            <User className="w-4 h-4" />
                            <span className="font-medium text-sm">{review.user}</span>
                            <Badge variant="secondary" className="text-xs ml-auto">New</Badge>
                            {review.rating && review.rating > 0 && (
                              <div className="flex gap-0.5 text-accent">
                                {[...Array(review.rating)].map((_, i) => (
                                  <span key={i} className="text-sm">★</span>
                                ))}
                              </div>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">{review.comment}</p>
                        </div>
                      ))}
                      {/* Existing reviews */}
                      {selectedPark.reviews.map((review, idx) => (
                        <div key={idx} className="p-3 bg-muted/50 rounded-lg">
                          <div className="flex items-center gap-2 mb-1">
                            <User className="w-4 h-4" />
                            <span className="font-medium text-sm">{review.user}</span>
                            {review.rating && review.rating > 0 && (
                              <div className="flex gap-0.5 ml-auto text-accent">
                                {[...Array(review.rating)].map((_, i) => (
                                  <span key={i} className="text-sm">★</span>
                                ))}
                              </div>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">{review.comment}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Improvement Recommendations */}
                  <div className="mt-6 border-t pt-4">
                    <Button
                      variant="outline"
                      className="w-full justify-between"
                      onClick={() => setShowRecommendations(!showRecommendations)}
                    >
                      <div className="flex items-center gap-2">
                        <Lightbulb className="w-5 h-5 text-yellow-500" />
                        <span className="font-semibold">Improvement Recommendations</span>
                      </div>
                      {showRecommendations ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </Button>
                    
                    {showRecommendations && (
                      <div className="mt-4 space-y-3">
                        <p className="text-sm text-muted-foreground mb-3">
                          Data-driven suggestions for city officials to enhance park accessibility and comfort.
                        </p>
                        {generateRecommendations(selectedPark).map((rec, idx) => (
                          <div key={idx} className="p-4 rounded-lg border-l-4 bg-muted/30" style={{
                            borderLeftColor: rec.priority === 'High' ? '#ef4444' : rec.priority === 'Medium' ? '#f59e0b' : '#10b981'
                          }}>
                            <div className="flex items-start justify-between mb-2">
                              <div>
                                <Badge 
                                  variant={rec.priority === 'High' ? 'destructive' : 'secondary'}
                                  className="mb-2"
                                >
                                  {rec.priority} Priority
                                </Badge>
                                <h4 className="font-semibold text-sm">{rec.category}</h4>
                              </div>
                              <span className="text-sm font-bold text-green-600">{rec.impact}</span>
                            </div>
                            <p className="text-sm mb-2">{rec.suggestion}</p>
                            <p className="text-xs text-muted-foreground italic">{rec.details}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ) : (
              <>
                {filteredParks.map(park => (
                  <Card 
                    key={park.id} 
                    className="cursor-pointer hover:shadow-lg transition-shadow"
                    onClick={() => {
                      setSelectedPark(park);
                      if (map) {
                        map.panTo(park.coordinates);
                        map.setZoom(14);
                      }
                    }}
                  >
                    <CardContent className="p-4">
                      <h3 className="font-bold text-lg text-primary mb-1">{park.name}</h3>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                        <MapPin className="w-4 h-4" />
                        {park.city}
                      </div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium">Comfort Score:</span>
                        <span className="text-lg font-bold" style={{color: getMarkerColor(park)}}>
                          {getComfortScore(park)}/100
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {park.elderly_friendly && <Badge variant="outline" className="text-xs">Elderly</Badge>}
                        {park.child_friendly && <Badge variant="outline" className="text-xs">Children</Badge>}
                        {park.wheelchair_accessible && <Badge variant="outline" className="text-xs">Accessible</Badge>}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </>
            )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-primary/5 py-6 px-4 mt-12">
        <div className="container max-w-6xl mx-auto text-center">
          <p className="text-sm text-muted-foreground">
            Empark: Mapping well-being, not just accessibility. Supporting Vision 2030's goal of healthier, more inclusive cities.
          </p>
        </div>
      </footer>
    </div>
  );
}
