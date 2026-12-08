"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  FaStore,
  FaSchool,
  FaMapMarkerAlt,
  FaCamera,
  FaTimes,
  FaSpinner,
  FaCheckCircle,
  FaExclamationTriangle,
  FaCity,
  FaMicrophone,
  FaMicrophoneSlash,
  FaChevronRight,
  FaChevronLeft,
  FaShieldAlt,
  FaInfoCircle,
  FaSearch,
  FaRedo,
  FaPlusCircle,
} from "react-icons/fa";

import { parseGoogleLocationString } from "../utils/parseGoogleLocation";
import AddSchoolModal from "./AddSchoolModal";

// 36 Districts of Maharashtra
const MAHARASHTRA_DISTRICTS = [
  "Ahmednagar", "Akola", "Amravati", "Aurangabad", "Beed", "Bhandara",
  "Buldhana", "Chandrapur", "Dhule", "Gadchiroli", "Gondia", "Hingoli",
  "Jalgaon", "Jalna", "Kolhapur", "Latur", "Mumbai City", "Mumbai Suburban",
  "Nagpur", "Nanded", "Nandurbar", "Nashik", "Osmanabad", "Palghar",
  "Parbhani", "Pune", "Raigad", "Ratnagiri", "Sangli", "Satara",
  "Sindhudurg", "Solapur", "Thane", "Wardha", "Washim", "Yavatmal"
];

function calculateDistanceInMeters(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export default function SubmitStallReportModal({
  petitionId,
  isOpen,
  onClose,
  onSuccess,
  token,
  initialData,
}) {
  const [step, setStep] = useState(1); // 1: Type/Location, 2: Describe, 3: Review
  const [cities, setCities] = useState([]);
  const [selectedCity, setSelectedCity] = useState(initialData?.city || "Mumbai");
  const [taluka, setTaluka] = useState(initialData?.taluka || "");
  const [villageTown, setVillageTown] = useState(initialData?.villageTown || "");
  const [landmark, setLandmark] = useState(initialData?.landmark || "");
  const [schools, setSchools] = useState([]);
  const [selectedSchoolId, setSelectedSchoolId] = useState("");
  const [customSchool, setCustomSchool] = useState(null);
  const [schoolSearchQuery, setSchoolSearchQuery] = useState("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [step1SchoolFilter, setStep1SchoolFilter] = useState("");
  const [mapApiLoaded, setMapApiLoaded] = useState(false);

  const [shopName, setShopName] = useState(initialData?.shopName || "");
  const [ownerPhone, setOwnerPhone] = useState(initialData?.ownerPhone || "");
  const [description, setDescription] = useState("");
  const [latitude, setLatitude] = useState(initialData?.latitude ? String(initialData.latitude) : "");
  const [longitude, setLongitude] = useState(initialData?.longitude ? String(initialData.longitude) : "");
  const [googleMapsUrl, setGoogleMapsUrl] = useState("");
  const [imageFiles, setImageFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [fetchingData, setFetchingData] = useState(true);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [success, setSuccess] = useState("");
  const [submittedReport, setSubmittedReport] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isMiniStreetView, setIsMiniStreetView] = useState(false);
  const [miniMapType, setMiniMapType] = useState("roadmap"); // 'roadmap' | 'hybrid'
  const [svLoading, setSvLoading] = useState(false);
  const [svMessage, setSvMessage] = useState("");
  const [miniStreetViewPin, setMiniStreetViewPin] = useState(null);
  const [showAddSchoolModal, setShowAddSchoolModal] = useState(false);

  const miniMapRef = useRef(null);
  const miniMapInstanceRef = useRef(null);
  const miniMarkerRef = useRef(null);
  const schoolMarkerRef = useRef(null);
  const schoolCircleRef = useRef(null);
  const mapSearchInputRef = useRef(null);
  const autocompleteRef = useRef(null);
  const searchDropdownRef = useRef(null);
  const recognitionRef = useRef(null);
  const voiceBaseTextRef = useRef("");

  const backendUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
  const GOOGLE_MAPS_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

  // Ensure Google Maps JS SDK with places and geometry is loaded
  useEffect(() => {
    if (!isOpen) return;
    if (typeof window === "undefined") return;

    if (window.google && window.google.maps && window.google.maps.places) {
      setMapApiLoaded(true);
      return;
    }

    if (document.getElementById("google-maps-sdk")) {
      const interval = setInterval(() => {
        if (window.google && window.google.maps && window.google.maps.places) {
          clearInterval(interval);
          setMapApiLoaded(true);
        }
      }, 150);
      return () => clearInterval(interval);
    }

    const script = document.createElement("script");
    script.id = "google-maps-sdk";
    script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=places,geometry`;
    script.async = true;
    script.defer = true;
    script.onload = () => setMapApiLoaded(true);
    document.head.appendChild(script);
  }, [isOpen, GOOGLE_MAPS_API_KEY]);

  // Google Maps URL auto-parse
  const handleGoogleMapsUrlChange = (val) => {
    setGoogleMapsUrl(val);
    if (!val) return;
    const coords = parseGoogleLocationString(val);
    if (coords) {
      setLatitude(coords.lat.toString());
      setLongitude(coords.lng.toString());
    }
  };

  // Synchronize initialData prop when modal opens or prefill data updates
  useEffect(() => {
    if (isOpen && initialData) {
      if (initialData.city) setSelectedCity(initialData.city);
      if (initialData.taluka) setTaluka(initialData.taluka);
      if (initialData.villageTown) setVillageTown(initialData.villageTown);
      if (initialData.landmark) setLandmark(initialData.landmark);
      if (initialData.shopName) setShopName(initialData.shopName);
      if (initialData.ownerPhone) setOwnerPhone(initialData.ownerPhone);
      if (initialData.latitude) setLatitude(String(initialData.latitude));
      if (initialData.longitude) setLongitude(String(initialData.longitude));
      if (initialData.description) setDescription(initialData.description);
      if (initialData.school) {
        setSelectedSchoolId(initialData.school._id || "");
        setCustomSchool(initialData.school);
      }
    }
  }, [isOpen, initialData]);

  // Fetch Cities
  useEffect(() => {
    if (!isOpen) return;

    const fetchCities = async () => {
      try {
        setFetchingData(true);
        const res = await fetch(`${backendUrl}/api/stall-reports/cities`);
        if (res.ok) {
          const data = await res.json();
          const fetchedCities = data.cities || [];
          // Merge with MAHARASHTRA_DISTRICTS
          const allDistricts = Array.from(
            new Set([...MAHARASHTRA_DISTRICTS, ...fetchedCities])
          ).sort();
          setCities(allDistricts);
          if (!selectedCity && allDistricts.length > 0) {
            setSelectedCity(allDistricts[0]);
          }
        }
      } catch (err) {
        console.error("Error fetching cities:", err);
        setCities(MAHARASHTRA_DISTRICTS);
      } finally {
        setFetchingData(false);
      }
    };

    fetchCities();
  }, [isOpen, backendUrl]);

  // Fetch Schools for selected city
  useEffect(() => {
    if (!selectedCity) return;

    const fetchSchools = async () => {
      try {
        const res = await fetch(
          `${backendUrl}/api/stall-reports/schools?city=${encodeURIComponent(
            selectedCity
          )}`
        );
        if (res.ok) {
          const data = await res.json();
          const fetchedSchools = data.schools || [];
          setSchools(fetchedSchools);
          if (fetchedSchools.length > 0) {
            const preferredId = initialData?.school?._id || selectedSchoolId;
            const matchedSchool = preferredId
              ? fetchedSchools.find((s) => String(s._id) === String(preferredId))
              : null;
            const targetSchool = matchedSchool || fetchedSchools[0];
            setSelectedSchoolId(targetSchool._id);
            if (targetSchool.location?.coordinates && (!matchedSchool || (!latitude && !longitude))) {
              setLongitude(String(targetSchool.location.coordinates[0]));
              setLatitude(String(targetSchool.location.coordinates[1]));
            }
          } else {
            setSelectedSchoolId(initialData?.school?._id || "");
          }
        }
      } catch (err) {
        console.error("Error fetching schools:", err);
      }
    };

    fetchSchools();
  }, [selectedCity, backendUrl]);

  const handleSchoolChange = (schoolId) => {
    setSelectedSchoolId(schoolId);
    setCustomSchool(null);
    setFieldErrors((prev) => ({ ...prev, selectedSchoolId: "" }));
    const chosen = schools.find((s) => String(s._id) === String(schoolId));
    if (chosen && chosen.location?.coordinates) {
      setLongitude(String(chosen.location.coordinates[0]));
      setLatitude(String(chosen.location.coordinates[1]));
    }
  };

  // Resolve current active target school (from DB or Google Places / custom)
  const currentSchool = React.useMemo(() => {
    if (customSchool && customSchool._id === selectedSchoolId) {
      return customSchool;
    }
    const found = schools.find((s) => s._id === selectedSchoolId);
    return found || customSchool || (schools.length > 0 ? schools[0] : null);
  }, [schools, selectedSchoolId, customSchool]);

  // Filter schools for Step 1
  const filteredStep1Schools = React.useMemo(() => {
    if (!step1SchoolFilter.trim()) return schools;
    const q = step1SchoolFilter.toLowerCase().trim();
    return schools.filter(
      (s) =>
        s.name?.toLowerCase().includes(q) ||
        s.address?.toLowerCase().includes(q) ||
        s.city?.toLowerCase().includes(q)
    );
  }, [schools, step1SchoolFilter]);

  // Filter matching schools for Step 2 Search Bar
  const matchingSchoolsForMap = React.useMemo(() => {
    if (!schoolSearchQuery.trim()) {
      return schools.slice(0, 8);
    }
    const q = schoolSearchQuery.toLowerCase().trim();
    return schools
      .filter(
        (s) =>
          s.name?.toLowerCase().includes(q) ||
          s.address?.toLowerCase().includes(q) ||
          s.city?.toLowerCase().includes(q) ||
          s.taluka?.toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [schools, schoolSearchQuery]);

  // Calculate live distance to current school
  const liveDistance = React.useMemo(() => {
    if (!currentSchool?.location?.coordinates || !latitude || !longitude) {
      return null;
    }
    const schoolLng = currentSchool.location.coordinates[0];
    const schoolLat = currentSchool.location.coordinates[1];
    return calculateDistanceInMeters(
      schoolLat,
      schoolLng,
      parseFloat(latitude),
      parseFloat(longitude)
    );
  }, [currentSchool, latitude, longitude]);

  // Point map directly to a school, center zoom 18, render 50m buffer and place stall pin
  const pointMapToSchool = (school, offsetStall = true) => {
    if (!school || !school.location?.coordinates) return;
    const schoolLng = Number(school.location.coordinates[0]);
    const schoolLat = Number(school.location.coordinates[1]);
    const schoolPos = { lat: schoolLat, lng: schoolLng };

    // Stall location: offset slightly (~15m away at gate/footpath) if offsetStall requested
    const stallLat = offsetStall ? (schoolLat + 0.00014).toFixed(6) : (latitude || (schoolLat + 0.00014).toFixed(6));
    const stallLng = offsetStall ? (schoolLng + 0.00014).toFixed(6) : (longitude || (schoolLng + 0.00014).toFixed(6));
    const stallPos = { lat: parseFloat(stallLat), lng: parseFloat(stallLng) };

    setLatitude(stallLat);
    setLongitude(stallLng);

    if (miniMapInstanceRef.current && window.google && window.google.maps) {
      const map = miniMapInstanceRef.current;
      map.panTo(schoolPos);
      map.setZoom(18);

      // 1. School Pin Marker
      if (!schoolMarkerRef.current) {
        schoolMarkerRef.current = new window.google.maps.Marker({
          position: schoolPos,
          map,
          title: school.name || "School",
          icon: {
            url: "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(`
              <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">
                <circle cx="20" cy="20" r="18" fill="#4338CA" stroke="#FFFFFF" stroke-width="2.5" />
                <text x="20" y="25" font-size="20" text-anchor="middle" fill="#FFFFFF">🏫</text>
              </svg>
            `),
            scaledSize: new window.google.maps.Size(40, 40),
            anchor: new window.google.maps.Point(20, 20),
          },
          zIndex: 10,
        });
      } else {
        schoolMarkerRef.current.setPosition(schoolPos);
        schoolMarkerRef.current.setTitle(school.name || "School");
        schoolMarkerRef.current.setMap(map);
      }

      // 2. 50m Violation Buffer Zone Circle
      if (!schoolCircleRef.current) {
        schoolCircleRef.current = new window.google.maps.Circle({
          map,
          center: schoolPos,
          radius: 50,
          fillColor: "#F43676",
          fillOpacity: 0.22,
          strokeColor: "#d81b60",
          strokeWeight: 2,
          strokeOpacity: 0.85,
          clickable: false,
          zIndex: 2,
        });
      } else {
        schoolCircleRef.current.setCenter(schoolPos);
        schoolCircleRef.current.setMap(map);
      }

      // 3. Draggable Food Stall Marker
      if (!miniMarkerRef.current) {
        miniMarkerRef.current = new window.google.maps.Marker({
          position: stallPos,
          map,
          draggable: true,
          title: "Stall Location (Drag to adjust)",
          zIndex: 20,
        });
        miniMarkerRef.current.addListener("dragend", (e) => {
          const newLat = e.latLng.lat().toFixed(6);
          const newLng = e.latLng.lng().toFixed(6);
          setLatitude(newLat);
          setLongitude(newLng);
        });
      } else {
        miniMarkerRef.current.setPosition(stallPos);
        miniMarkerRef.current.setMap(map);
      }
    }
  };

  const handleSelectSchoolFromSearch = (school) => {
    setSelectedSchoolId(school._id);
    if (school.isGooglePlace || !schools.some((s) => s._id === school._id)) {
      setCustomSchool(school);
    }
    setSchoolSearchQuery(school.name);
    setIsSearchFocused(false);
    pointMapToSchool(school, true);
  };

  const handleCenterOnSchool = () => {
    if (currentSchool) {
      pointMapToSchool(currentSchool, false);
    }
  };

  // Close search dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        searchDropdownRef.current &&
        !searchDropdownRef.current.contains(e.target) &&
        mapSearchInputRef.current &&
        !mapSearchInputRef.current.contains(e.target)
      ) {
        setIsSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Initialize Native Google Maps Places Autocomplete on Map Search Bar in Step 2
  useEffect(() => {
    if (!isOpen || step !== 2) return;
    if (typeof window === "undefined" || !window.google || !window.google.maps || !window.google.maps.places) return;
    if (!mapSearchInputRef.current) return;

    if (!autocompleteRef.current) {
      const autocomplete = new window.google.maps.places.Autocomplete(
        mapSearchInputRef.current,
        {
          componentRestrictions: { country: "in" },
          fields: ["geometry", "name", "formatted_address", "place_id"],
        }
      );
      autocompleteRef.current = autocomplete;

      autocomplete.addListener("place_changed", () => {
        const place = autocomplete.getPlace();
        if (!place.geometry || !place.geometry.location) return;

        const lat = place.geometry.location.lat();
        const lng = place.geometry.location.lng();
        const schoolObj = {
          _id: place.place_id || `gplace_${Date.now()}`,
          name: place.name || place.formatted_address?.split(",")?.[0] || "Target School",
          address: place.formatted_address || selectedCity || "Maharashtra",
          city: selectedCity || "Maharashtra",
          location: {
            type: "Point",
            coordinates: [lng, lat],
          },
          isGooglePlace: true,
        };

        handleSelectSchoolFromSearch(schoolObj);
      });
    }
  }, [isOpen, step, mapApiLoaded]);

  // Mini-map initialization & sync (safely re-mounts when navigating back to Step 2)
  useEffect(() => {
    if (!isOpen || step !== 2) {
      // Detach old map refs when Step 2 unmounts so returning to Step 2 always re-renders cleanly
      if (schoolMarkerRef.current) {
        schoolMarkerRef.current.setMap(null);
        schoolMarkerRef.current = null;
      }
      if (schoolCircleRef.current) {
        schoolCircleRef.current.setMap(null);
        schoolCircleRef.current = null;
      }
      if (miniMarkerRef.current) {
        miniMarkerRef.current.setMap(null);
        miniMarkerRef.current = null;
      }
      miniMapInstanceRef.current = null;
      setIsMiniStreetView(false);
      setSvLoading(false);
      setSvMessage("");
      setMiniStreetViewPin(null);
      return;
    }

    const initMiniMap = () => {
      if (typeof window === "undefined" || !window.google || !window.google.maps) {
        return;
      }
      if (!miniMapRef.current) return;

      const schoolLat = currentSchool?.location?.coordinates?.[1];
      const schoolLng = currentSchool?.location?.coordinates?.[0];

      const latNum = parseFloat(latitude) || schoolLat || 19.076;
      const lngNum = parseFloat(longitude) || schoolLng || 72.8777;
      const center = { lat: latNum, lng: lngNum };

      const attachedDiv = miniMapInstanceRef.current?.getDiv?.();
      const needsFreshMap = !miniMapInstanceRef.current || attachedDiv !== miniMapRef.current;

      if (needsFreshMap) {
        if (schoolMarkerRef.current) {
          schoolMarkerRef.current.setMap(null);
          schoolMarkerRef.current = null;
        }
        if (schoolCircleRef.current) {
          schoolCircleRef.current.setMap(null);
          schoolCircleRef.current = null;
        }
        if (miniMarkerRef.current) {
          miniMarkerRef.current.setMap(null);
          miniMarkerRef.current = null;
        }

        const map = new window.google.maps.Map(miniMapRef.current, {
          center,
          zoom: 18,
          mapTypeId: miniMapType,
          disableDefaultUI: true,
          zoomControl: true,
          zoomControlOptions: {
            position: window.google.maps.ControlPosition.RIGHT_BOTTOM,
          },
          streetViewControl: true,
          streetViewControlOptions: {
            position: window.google.maps.ControlPosition.RIGHT_CENTER,
          },
          gestureHandling: "greedy",
        });
        miniMapInstanceRef.current = map;

        const sv = map.getStreetView();
        if (sv) {
          sv.setOptions({
            disableDoubleClickZoom: true,
            addressControl: false,
            enableCloseButton: false,
            fullscreenControl: false,
          });
          sv.addListener("visible_changed", () => {
            const visible = sv.getVisible();
            setIsMiniStreetView(visible);
            if (!visible) {
              setMiniStreetViewPin(null);
            } else {
              setTimeout(() => {
                try {
                  window.google.maps.event.trigger(sv, "resize");
                } catch {}
              }, 150);
            }
          });
        }

        // Stall Marker
        const marker = new window.google.maps.Marker({
          position: center,
          map,
          draggable: true,
          title: "Stall Location (Drag to adjust)",
          zIndex: 20,
        });
        miniMarkerRef.current = marker;

        marker.addListener("dragend", (e) => {
          const newLat = e.latLng.lat().toFixed(6);
          const newLng = e.latLng.lng().toFixed(6);
          setLatitude(newLat);
          setLongitude(newLng);
          setFieldErrors((prev) => ({ ...prev, location: "" }));
        });

        map.addListener("click", (e) => {
          const newLat = e.latLng.lat().toFixed(6);
          const newLng = e.latLng.lng().toFixed(6);
          setLatitude(newLat);
          setLongitude(newLng);
          setFieldErrors((prev) => ({ ...prev, location: "" }));
          marker.setPosition(e.latLng);
        });

        // Draw School Marker & 50m Circle if coordinates exist
        if (schoolLat && schoolLng) {
          const schoolPos = { lat: schoolLat, lng: schoolLng };
          schoolMarkerRef.current = new window.google.maps.Marker({
            position: schoolPos,
            map,
            title: currentSchool.name || "Target School",
            icon: {
              url: "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(`
                <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">
                  <circle cx="20" cy="20" r="18" fill="#4338CA" stroke="#FFFFFF" stroke-width="2.5" />
                  <text x="20" y="25" font-size="20" text-anchor="middle" fill="#FFFFFF">🏫</text>
                </svg>
              `),
              scaledSize: new window.google.maps.Size(40, 40),
              anchor: new window.google.maps.Point(20, 20),
            },
            zIndex: 10,
          });

          schoolCircleRef.current = new window.google.maps.Circle({
            map,
            center: schoolPos,
            radius: 50,
            fillColor: "#F43676",
            fillOpacity: 0.22,
            strokeColor: "#d81b60",
            strokeWeight: 2,
            strokeOpacity: 0.85,
            clickable: false,
            zIndex: 2,
          });
        }
      } else {
        // Map instance already attached to current DOM node: synchronize markers
        if (schoolLat && schoolLng) {
          const schoolPos = { lat: schoolLat, lng: schoolLng };
          if (schoolMarkerRef.current) {
            schoolMarkerRef.current.setPosition(schoolPos);
            schoolMarkerRef.current.setTitle(currentSchool.name || "Target School");
            schoolMarkerRef.current.setMap(miniMapInstanceRef.current);
          }
          if (schoolCircleRef.current) {
            schoolCircleRef.current.setCenter(schoolPos);
            schoolCircleRef.current.setMap(miniMapInstanceRef.current);
          }
        }
        if (miniMarkerRef.current && latitude && longitude) {
          miniMarkerRef.current.setPosition({
            lat: parseFloat(latitude),
            lng: parseFloat(longitude),
          });
        }
      }
    };

    const timer = setTimeout(initMiniMap, 120);
    return () => clearTimeout(timer);
  }, [isOpen, step, mapApiLoaded, currentSchool?._id]);

  // Reset mini-map & stall pin back to starting school center
  const handleResetMiniMap = () => {
    setSvMessage("");
    setMiniStreetViewPin(null);
    setMiniMapType("roadmap");
    setIsMiniStreetView(false);

    const schoolLat = currentSchool?.location?.coordinates?.[1];
    const schoolLng = currentSchool?.location?.coordinates?.[0];
    const resetLat = schoolLat || parseFloat(initialData?.latitude) || 19.076;
    const resetLng = schoolLng || parseFloat(initialData?.longitude) || 72.8777;

    setLatitude(String(resetLat));
    setLongitude(String(resetLng));
    setFieldErrors((prev) => ({ ...prev, location: "" }));

    const map = miniMapInstanceRef.current;
    if (map && window.google && window.google.maps) {
      const sv = map.getStreetView();
      if (sv) sv.setVisible(false);
      const pos = new window.google.maps.LatLng(resetLat, resetLng);
      map.setMapTypeId("roadmap");
      map.setCenter(pos);
      map.setZoom(18);
      if (miniMarkerRef.current) {
        miniMarkerRef.current.setPosition(pos);
      }
    }
  };

  // Switch between 2D Road & Satellite inside the Step 2 Mini-Map
  const switchMiniMapType = (nextType) => {
    setMiniMapType(nextType);
    setSvMessage("");
    const map = miniMapInstanceRef.current;
    if (!map) return;
    if (isMiniStreetView) {
      const sv = map.getStreetView();
      if (sv) sv.setVisible(false);
      setIsMiniStreetView(false);
      setMiniStreetViewPin(null);
    }
    map.setMapTypeId(nextType);
  };

  // Toggle 360° Google Street View inside the Step 2 Mini-Map using StreetViewService (searches up to 1km radius)
  const toggleMiniStreetView = () => {
    const map = miniMapInstanceRef.current;
    if (!map || !window.google || !window.google.maps) return;
    const sv = map.getStreetView();
    if (!sv) return;

    setSvMessage("");

    if (isMiniStreetView) {
      sv.setVisible(false);
      setIsMiniStreetView(false);
      setMiniStreetViewPin(null);
      return;
    }

    const targetLat = parseFloat(latitude) || currentSchool?.location?.coordinates?.[1] || 19.076;
    const targetLng = parseFloat(longitude) || currentSchool?.location?.coordinates?.[0] || 72.8777;
    const targetLatLng = new window.google.maps.LatLng(targetLat, targetLng);

    const openPano = (data) => {
      const panoLoc = data?.location?.latLng;
      let heading = 165;
      if (panoLoc && window.google.maps.geometry?.spherical) {
        heading = window.google.maps.geometry.spherical.computeHeading(panoLoc, targetLatLng);
      }
      if (data?.location?.pano) {
        sv.setPano(data.location.pano);
      } else {
        sv.setPosition(targetLatLng);
      }
      sv.setPov({ heading, pitch: 0 });
      sv.setOptions({
        disableDoubleClickZoom: true,
        addressControl: false,
        enableCloseButton: false,
        fullscreenControl: false,
      });
      setIsMiniStreetView(true);
      sv.setVisible(true);
      setTimeout(() => {
        try {
          window.google.maps.event.trigger(sv, "resize");
        } catch {}
      }, 200);
    };

    if (!window.google.maps.StreetViewService) {
      openPano(null);
      return;
    }

    setSvLoading(true);
    const svService = new window.google.maps.StreetViewService();
    svService.getPanorama(
      {
        location: targetLatLng,
        radius: 250,
        preference: window.google.maps.StreetViewPreference.NEAREST,
      },
      (data, status) => {
        if (status === window.google.maps.StreetViewStatus.OK && data) {
          setSvLoading(false);
          openPano(data);
        } else {
          // Retry with wider 1000m radius in case school campus is set back from the main road
          svService.getPanorama(
            {
              location: targetLatLng,
              radius: 1000,
              preference: window.google.maps.StreetViewPreference.NEAREST,
            },
            (wideData, wideStatus) => {
              setSvLoading(false);
              if (wideStatus === window.google.maps.StreetViewStatus.OK && wideData) {
                openPano(wideData);
              } else {
                setSvMessage(
                  "360° Street View imagery is not available near this school yet. Try Satellite view or drag the red marker."
                );
              }
            }
          );
        }
      }
    );
  };

  // Apply pinned 360° coordinates to the stall location & return to 2D map view
  const applyMiniStreetViewCoords = (pinLat, pinLng) => {
    const latStr = Number(pinLat).toFixed(6);
    const lngStr = Number(pinLng).toFixed(6);
    setLatitude(latStr);
    setLongitude(lngStr);
    setFieldErrors((prev) => ({ ...prev, location: "" }));

    const map = miniMapInstanceRef.current;
    if (map && window.google) {
      const pos = new window.google.maps.LatLng(parseFloat(latStr), parseFloat(lngStr));
      if (miniMarkerRef.current) {
        miniMarkerRef.current.setPosition(pos);
      }
      map.panTo(pos);
      map.setZoom(18);
      const sv = map.getStreetView();
      if (sv) sv.setVisible(false);
    }
    setIsMiniStreetView(false);
    setMiniStreetViewPin(null);
  };

  const handlePinCurrent360Spot = () => {
    const sv = miniMapInstanceRef.current?.getStreetView();
    const pos = sv?.getPosition();
    if (!pos) return;
    const pov = sv?.getPov() || { heading: 0 };
    const camLat = pos.lat();
    const camLng = pos.lng();
    const headingRad = ((pov.heading || 0) * Math.PI) / 180;
    const dMeters = 10;
    const R = 6378137;
    const dLat = ((dMeters * Math.cos(headingRad)) / R) * (180 / Math.PI);
    const dLng = ((dMeters * Math.sin(headingRad)) / (R * Math.cos((camLat * Math.PI) / 180))) * (180 / Math.PI);
    applyMiniStreetViewCoords(camLat + dLat, camLng + dLng);
  };

  // Double-click anywhere in 360° Street View in the modal mini-map to drop a pin
  useEffect(() => {
    const container = miniMapRef.current;
    if (!container || !isMiniStreetView || step !== 2) return;

    const handleDblClick = (e) => {
      e.preventDefault();
      e.stopPropagation();

      const rect = container.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const clickY = e.clientY - rect.top;

      const sv = miniMapInstanceRef.current?.getStreetView();
      const pos = sv?.getPosition();
      const pov = sv?.getPov() || { heading: 0, pitch: 0, zoom: 1 };
      const camLat = pos ? pos.lat() : parseFloat(latitude) || currentSchool?.location?.coordinates?.[1] || 19.076;
      const camLng = pos ? pos.lng() : parseFloat(longitude) || currentSchool?.location?.coordinates?.[0] || 72.8777;

      const zoom = sv?.getZoom() || 1;
      const fov = 90 / Math.pow(2, Math.max(0, zoom - 1));
      const relX = (clickX - rect.width / 2) / (rect.width / 2);
      const clickHeading = (pov.heading + relX * (fov / 2) + 360) % 360;

      const headingRad = (clickHeading * Math.PI) / 180;
      const dMeters = 15;
      const R = 6378137;
      const dLat = ((dMeters * Math.cos(headingRad)) / R) * (180 / Math.PI);
      const dLng = ((dMeters * Math.sin(headingRad)) / (R * Math.cos((camLat * Math.PI) / 180))) * (180 / Math.PI);
      const pinLat = Number((camLat + dLat).toFixed(6));
      const pinLng = Number((camLng + dLng).toFixed(6));

      const sLat = currentSchool?.location?.coordinates?.[1];
      const sLng = currentSchool?.location?.coordinates?.[0];
      const dist = sLat && sLng ? calculateDistanceInMeters(sLat, sLng, pinLat, pinLng) : null;

      setMiniStreetViewPin({
        x: Math.min(Math.max(clickX, 90), Math.max(90, rect.width - 90)),
        y: Math.min(Math.max(clickY, 90), Math.max(90, rect.height - 20)),
        lat: pinLat,
        lng: pinLng,
        distance: dist,
        isInside50m: dist !== null && dist <= 50,
      });
    };

    container.addEventListener("dblclick", handleDblClick, true);
    return () => {
      container.removeEventListener("dblclick", handleDblClick, true);
    };
  }, [isMiniStreetView, step, latitude, longitude, currentSchool]);

  // Voice recognition mic toggle (cleanly tracks base text so interim results never duplicate words)
  const handleToggleVoiceInput = () => {
    if (typeof window === "undefined") return;
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert("Speech recognition is not supported in this browser. Please use Chrome or Safari.");
      return;
    }

    if (isRecording) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
      setIsRecording(false);
      return;
    }

    try {
      // Save existing text before starting this voice session
      voiceBaseTextRef.current = description.trim();

      const recognition = new SpeechRecognition();
      recognition.lang = "en-IN"; // Supports English / Hindi / Marathi accents
      recognition.interimResults = true;
      recognition.continuous = false;

      recognition.onstart = () => {
        setIsRecording(true);
      };

      recognition.onresult = (event) => {
        let finalTranscript = "";
        let interimTranscript = "";
        for (let i = 0; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript || "";
          if (event.results[i].isFinal) {
            finalTranscript += piece;
          } else {
            interimTranscript += piece;
          }
        }
        const spoken = `${finalTranscript}${interimTranscript}`.trim();
        const base = voiceBaseTextRef.current;
        const combined = base && spoken ? `${base} ${spoken}` : spoken || base;
        setDescription(combined);
        if (combined.trim().length >= 10) {
          setFieldErrors((prev) => ({ ...prev, description: "" }));
        }
      };

      recognition.onerror = (event) => {
        console.warn("Speech recognition error:", event.error);
        setIsRecording(false);
      };

      recognition.onend = () => {
        setIsRecording(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.error("Speech recognition error:", err);
      setIsRecording(false);
    }
  };

  const handleAddImages = (e) => {
    const files = Array.from(e.target.files || []);
    const remaining = 5 - imageFiles.length;
    if (remaining <= 0) {
      setError("Maximum 5 photos allowed.");
      e.target.value = "";
      return;
    }
    const validFiles = [];
    for (const file of files) {
      if (!file.type.startsWith("image/")) {
        setError(`"${file.name}" is not a valid image file.`);
        continue;
      }
      if (file.size > 10 * 1024 * 1024) {
        setError(`"${file.name}" exceeds the 10MB size limit.`);
        continue;
      }
      validFiles.push(file);
    }
    if (validFiles.length > 0) {
      const newFiles = validFiles.slice(0, remaining);
      setImageFiles((prev) => [...prev, ...newFiles]);
    }
    e.target.value = "";
  };

  const handleRemoveImage = (index) => {
    setImageFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleGetLiveLocation = () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser.");
      return;
    }
    setGpsLoading(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude.toFixed(6);
        const lng = position.coords.longitude.toFixed(6);
        setLatitude(lat);
        setLongitude(lng);
        setGpsLoading(false);

        if (miniMapInstanceRef.current && window.google) {
          const pos = new window.google.maps.LatLng(parseFloat(lat), parseFloat(lng));
          miniMapInstanceRef.current.setCenter(pos);
          miniMapInstanceRef.current.setZoom(18);
          if (miniMarkerRef.current) {
            miniMarkerRef.current.setPosition(pos);
          }
        }
      },
      (err) => {
        setGpsLoading(false);
        if (err.code === 1) {
          setError("Location permission denied. Please enable GPS permissions.");
        } else {
          setError("Could not retrieve GPS location: " + err.message);
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const resetForm = () => {
    setStep(1);
    setShopName("");
    setOwnerPhone("");
    setDescription("");
    setTaluka("");
    setVillageTown("");
    setLandmark("");
    setLatitude("");
    setLongitude("");
    setGoogleMapsUrl("");
    setImageFiles([]);
    setError("");
    setFieldErrors({});
    setSuccess("");
    setSubmittedReport(null);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    setIsRecording(false);
    setIsMiniStreetView(false);
    setMiniStreetViewPin(null);
    voiceBaseTextRef.current = "";
    setSchoolSearchQuery("");
    setIsSearchFocused(false);
    setCustomSchool(null);
    setStep1SchoolFilter("");
    setShowAddSchoolModal(false);
    if (schoolMarkerRef.current) {
      schoolMarkerRef.current.setMap(null);
      schoolMarkerRef.current = null;
    }
    if (schoolCircleRef.current) {
      schoolCircleRef.current.setMap(null);
      schoolCircleRef.current = null;
    }
    miniMarkerRef.current = null;
    miniMapInstanceRef.current = null;
    autocompleteRef.current = null;
  };

  const handleClose = () => {
    const wasSubmitted = Boolean(submittedReport);
    resetForm();
    if (wasSubmitted && onSuccess) {
      onSuccess();
    }
    onClose();
  };

  const handleNext = () => {
    setError("");
    const nextFieldErrors = {};

    if (step === 1) {
      if (!selectedCity || !selectedCity.trim()) {
        nextFieldErrors.selectedCity = "Please select a District.";
      }
      if (step1SchoolFilter.trim() && filteredStep1Schools.length === 0) {
        nextFieldErrors.selectedSchoolId =
          "Searched school was not found. Clear search to pick another school or click '+ Request Missing School'.";
      } else if (!selectedSchoolId && !customSchool) {
        nextFieldErrors.selectedSchoolId =
          schools.length > 0
            ? "Please select the nearby Target School."
            : "No mapped school found for this district. Please pick a district with a mapped school or request a missing school first.";
      }

      if (Object.keys(nextFieldErrors).length > 0) {
        setFieldErrors(nextFieldErrors);
        setError(Object.values(nextFieldErrors)[0]);
        return;
      }

      setFieldErrors({});
      setStep(2);
    } else if (step === 2) {
      const trimmedShop = shopName.trim();
      const trimmedDesc = description.trim();
      const latNum = parseFloat(latitude);
      const lngNum = parseFloat(longitude);

      if (!trimmedShop) {
        nextFieldErrors.shopName = "Please enter the Shop / Stall name.";
      } else if (trimmedShop.length < 2) {
        nextFieldErrors.shopName = "Shop / Stall name must be at least 2 characters.";
      }

      if (ownerPhone.trim()) {
        const digitsOnly = ownerPhone.replace(/\D/g, "");
        if (digitsOnly.length < 10 || digitsOnly.length > 15) {
          nextFieldErrors.ownerPhone = "Please enter a valid 10-digit stall owner phone number (or leave blank).";
        }
      }

      if (!trimmedDesc) {
        nextFieldErrors.description = "Please describe your grievance before continuing.";
      } else if (trimmedDesc.length < 10) {
        nextFieldErrors.description = "Please provide a brief description (at least 10 characters).";
      }

      if (
        !latitude ||
        !longitude ||
        isNaN(latNum) ||
        isNaN(lngNum) ||
        latNum < -90 ||
        latNum > 90 ||
        lngNum < -180 ||
        lngNum > 180
      ) {
        nextFieldErrors.location = "Please pinpoint the stall location on the map or capture your GPS location.";
      }

      if (Object.keys(nextFieldErrors).length > 0) {
        setFieldErrors(nextFieldErrors);
        setError(Object.values(nextFieldErrors)[0]);
        return;
      }

      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
        setIsRecording(false);
      }

      setFieldErrors({});
      setStep(3);
    }
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    setError("");
    setSuccess("");

    const latNum = parseFloat(latitude);
    const lngNum = parseFloat(longitude);
    if (
      !selectedCity ||
      (!selectedSchoolId && !customSchool) ||
      shopName.trim().length < 2 ||
      description.trim().length < 10 ||
      isNaN(latNum) ||
      isNaN(lngNum)
    ) {
      setError("Please complete all required fields (district, school, shop name, description, and valid GPS location).");
      return;
    }

    try {
      setLoading(true);
      const authToken =
        token ||
        (typeof window !== "undefined"
          ? JSON.parse(localStorage.getItem("user") || "{}")?.token || ""
          : "");

      const formData = new FormData();
      formData.append("petitionId", petitionId || "");
      formData.append("city", selectedCity);
      formData.append("district", selectedCity);
      formData.append("taluka", taluka);
      formData.append("villageTown", villageTown);
      formData.append("landmark", landmark);
      formData.append("schoolId", selectedSchoolId);
      if (currentSchool) {
        formData.append("schoolName", currentSchool.name || "");
        formData.append("schoolAddress", currentSchool.address || "");
        if (currentSchool.location?.coordinates) {
          formData.append("schoolLongitude", currentSchool.location.coordinates[0]);
          formData.append("schoolLatitude", currentSchool.location.coordinates[1]);
        }
      }
      formData.append("shopName", shopName);
      if (ownerPhone.trim()) {
        formData.append("ownerPhone", ownerPhone.trim());
      }
      formData.append("description", description);
      formData.append("latitude", parseFloat(latitude));
      formData.append("longitude", parseFloat(longitude));
      imageFiles.forEach((file) => {
        formData.append("images", file);
      });

      const res = await fetch(`${backendUrl}/api/stall-reports`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
        body: formData,
      });

      const data = await res.json();

      if (res.ok) {
        const successMsg =
          data.message ||
          "Your stall report request has been submitted successfully! It will be visible once approved by admin.";
        setSuccess(successMsg);
        setSubmittedReport({
          grievanceId: data.report?.grievanceId || "",
          shopName,
          schoolName: currentSchool?.name || "Target School",
          city: selectedCity,
          message: successMsg,
        });
      } else {
        setError(data.message || "Failed to submit grievance.");
      }
    } catch (err) {
      setError("Error submitting grievance: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  if (showAddSchoolModal) {
    return (
      <AddSchoolModal
        isOpen={true}
        existingCities={cities}
        initialData={{
          city: selectedCity || "",
          schoolName: step1SchoolFilter.trim() || "",
        }}
        onClose={() => setShowAddSchoolModal(false)}
        onSuccess={() => {
          setShowAddSchoolModal(false);
        }}
      />
    );
  }

  return (
    <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-[99999] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-xl w-full p-5 sm:p-7 shadow-2xl space-y-4 border border-pink-100/90 my-6 relative">
        {/* Top Header Card (Pink & White Website Theme) */}
        <div className="bg-gradient-to-r from-[#d81b60] via-[#F43676] to-[#e02a60] text-white p-4 rounded-2xl flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center text-white text-lg">
              <FaShieldAlt />
            </div>
            <div>
              <h3 className="font-extrabold text-sm sm:text-base leading-tight">
                Report School Buffer Food Stall
              </h3>
              <p className="text-[11px] text-pink-50 font-normal">
                50m School Buffer Zone Vigilance & Enforcement
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="w-7 h-7 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-colors cursor-pointer text-xs"
          >
            <FaTimes />
          </button>
        </div>

        {/* Submitted Confirmation Screen */}
        {submittedReport ? (
          <div className="py-4 text-center space-y-4 animate-in fade-in duration-200">
            <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 border-4 border-emerald-50 flex items-center justify-center text-emerald-600 shadow-sm">
              <FaCheckCircle className="text-3xl" />
            </div>

            <div className="space-y-1.5">
              <h4 className="text-lg font-extrabold text-gray-900">
                Request Submitted Successfully!
              </h4>
              <p className="text-xs text-gray-600 max-w-md mx-auto leading-relaxed">
                {submittedReport.message}
              </p>
            </div>

            <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-2xl p-4 text-left space-y-2 text-xs">
              {submittedReport.grievanceId && (
                <div className="flex items-center justify-between border-b border-emerald-200/60 pb-2">
                  <span className="text-gray-500 font-medium">Reference ID:</span>
                  <span className="font-mono font-extrabold text-emerald-800 bg-white px-2 py-0.5 rounded-lg border border-emerald-200">
                    {submittedReport.grievanceId}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between border-b border-emerald-200/60 pb-2">
                <span className="text-gray-500 font-medium">Reported Stall:</span>
                <span className="font-bold text-gray-900">{submittedReport.shopName}</span>
              </div>
              <div className="flex items-center justify-between border-b border-emerald-200/60 pb-2">
                <span className="text-gray-500 font-medium">Target School:</span>
                <span className="font-bold text-gray-900">{submittedReport.schoolName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-500 font-medium">Status:</span>
                <span className="inline-flex items-center gap-1 font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full text-[11px]">
                  Pending Admin Review
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="w-full py-2.5 bg-gradient-to-r from-[#F43676] to-[#e02a60] hover:from-[#e02a60] text-white font-extrabold text-xs rounded-xl shadow-md shadow-pink-500/20 flex items-center justify-center gap-2 cursor-pointer transition-all"
            >
              <FaCheckCircle className="text-xs" />
              <span>Done</span>
            </button>
          </div>
        ) : (
          <>
        {/* Stepper (Location -> Describe -> Review) */}
        <div className="flex items-center justify-between px-2 pt-1 border-b border-pink-100 pb-3">
          <div className="flex items-center gap-2">
            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                step > 1
                  ? "bg-emerald-500 text-white"
                  : step === 1
                  ? "bg-gradient-to-r from-[#F43676] to-[#e02a60] text-white shadow-xs"
                  : "bg-gray-100 text-gray-400"
              }`}
            >
              {step > 1 ? "✓" : "1"}
            </div>
            <span
              className={`text-xs font-bold ${
                step === 1 ? "text-[#F43676]" : "text-gray-500"
              }`}
            >
              Location
            </span>
          </div>

          <div
            className={`flex-1 h-0.5 mx-2 ${
              step > 1 ? "bg-emerald-500" : "bg-gray-200"
            }`}
          />

          <div className="flex items-center gap-2">
            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                step > 2
                  ? "bg-emerald-500 text-white"
                  : step === 2
                  ? "bg-gradient-to-r from-[#F43676] to-[#e02a60] text-white shadow-xs"
                  : "bg-gray-100 text-gray-400"
              }`}
            >
              {step > 2 ? "✓" : "2"}
            </div>
            <span
              className={`text-xs font-bold ${
                step === 2 ? "text-[#F43676]" : "text-gray-500"
              }`}
            >
              Describe
            </span>
          </div>

          <div
            className={`flex-1 h-0.5 mx-2 ${
              step > 2 ? "bg-emerald-500" : "bg-gray-200"
            }`}
          />

          <div className="flex items-center gap-2">
            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                step === 3
                  ? "bg-gradient-to-r from-[#F43676] to-[#e02a60] text-white shadow-xs"
                  : "bg-gray-100 text-gray-400"
              }`}
            >
              3
            </div>
            <span
              className={`text-xs font-bold ${
                step === 3 ? "text-[#F43676]" : "text-gray-500"
              }`}
            >
              Review
            </span>
          </div>
        </div>

        {/* Error / Success Alerts */}
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs p-3 rounded-xl flex items-center gap-2">
            <FaExclamationTriangle className="text-rose-500 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs p-3 rounded-xl flex items-center gap-2">
            <FaCheckCircle className="text-emerald-600 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* STEP 1: District, Taluka, School & Locality */}
        {step === 1 && (
          <div className="space-y-3.5 animate-in fade-in duration-200">
            <div className="space-y-0.5">
              <h4 className="text-sm font-bold text-gray-900">
                Where did this happen?
              </h4>
              <p className="text-xs text-gray-500">
                Select the district and the nearest monitored school in Maharashtra.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  District *
                </label>
                <select
                  value={selectedCity}
                  onChange={(e) => {
                    setSelectedCity(e.target.value);
                    setStep1SchoolFilter("");
                    setFieldErrors((prev) => ({ ...prev, selectedCity: "", selectedSchoolId: "" }));
                  }}
                  className={`w-full text-xs p-2.5 border rounded-xl outline-none focus:ring-2 bg-white font-medium text-gray-900 ${
                    fieldErrors.selectedCity
                      ? "border-rose-400 focus:ring-rose-200 focus:border-rose-500"
                      : "border-gray-300 focus:ring-pink-200 focus:border-[#F43676]"
                  }`}
                >
                  {cities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                {fieldErrors.selectedCity && (
                  <p className="text-[10px] text-rose-600 font-semibold mt-1">{fieldErrors.selectedCity}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Taluka / Area
                </label>
                <input
                  type="text"
                  value={taluka}
                  onChange={(e) => setTaluka(e.target.value)}
                  placeholder="e.g. Haveli / Andheri"
                  className="w-full text-xs p-2.5 border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-pink-200 focus:border-[#F43676] bg-white text-gray-900 font-medium"
                />
              </div>
            </div>

            {/* School Selection */}
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <FaSchool className="text-[#F43676]" /> Target School *
                </span>
                <span className="text-[10px] text-gray-400 font-normal">
                  {schools.length} schools mapped
                </span>
              </label>
              {schools.length === 0 ? (
                <div className="p-3.5 bg-pink-50/60 border border-pink-200 rounded-xl text-xs text-gray-600 text-center space-y-2">
                  <p className="font-medium">
                    No registered schools found for <strong>{selectedCity}</strong>.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowAddSchoolModal(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#F43676] to-[#e02a60] hover:from-[#e02a60] text-white font-bold text-xs shadow-sm cursor-pointer transition-all"
                  >
                    <FaPlusCircle className="text-xs" />
                    <span>+ Request Missing School</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="relative">
                    <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-pink-400 text-[11px] pointer-events-none" />
                    <input
                      type="text"
                      value={step1SchoolFilter}
                      onChange={(e) => {
                        const val = e.target.value;
                        setStep1SchoolFilter(val);
                        const q = val.toLowerCase().trim();
                        if (q) {
                          const matches = schools.filter(
                            (s) =>
                              s.name?.toLowerCase().includes(q) ||
                              s.address?.toLowerCase().includes(q) ||
                              s.city?.toLowerCase().includes(q)
                          );
                          if (
                            matches.length > 0 &&
                            !matches.some((m) => String(m._id) === String(selectedSchoolId))
                          ) {
                            handleSchoolChange(matches[0]._id);
                          }
                        }
                      }}
                      placeholder={`Search school in ${selectedCity}...`}
                      className="w-full text-xs pl-8 pr-7 py-2 border border-pink-200 rounded-xl outline-none focus:border-[#F43676] focus:ring-2 focus:ring-pink-100 bg-pink-50/40 text-gray-800 placeholder:text-gray-400"
                    />
                    {step1SchoolFilter && (
                      <button
                        type="button"
                        onClick={() => setStep1SchoolFilter("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-[11px] cursor-pointer"
                        title="Clear search"
                      >
                        <FaTimes />
                      </button>
                    )}
                  </div>

                  {filteredStep1Schools.length === 0 ? (
                    <div className="p-3.5 bg-pink-50/70 border border-pink-200 rounded-xl text-xs text-gray-700 text-center space-y-2">
                      <p className="font-medium">
                        No school found matching{" "}
                        <strong className="text-gray-900">&quot;{step1SchoolFilter.trim()}&quot;</strong> in{" "}
                        <strong>{selectedCity}</strong>.
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowAddSchoolModal(true)}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#F43676] to-[#e02a60] hover:from-[#e02a60] text-white font-bold text-xs shadow-sm cursor-pointer transition-all"
                      >
                        <FaPlusCircle className="text-xs" />
                        <span>+ Request Missing School</span>
                      </button>
                    </div>
                  ) : (
                    <select
                      value={selectedSchoolId}
                      onChange={(e) => handleSchoolChange(e.target.value)}
                      className={`w-full text-xs p-2.5 border rounded-xl outline-none focus:ring-2 bg-white font-medium text-gray-900 ${
                        fieldErrors.selectedSchoolId
                          ? "border-rose-400 focus:ring-rose-200 focus:border-rose-500"
                          : "border-gray-300 focus:ring-pink-200 focus:border-[#F43676]"
                      }`}
                    >
                      {filteredStep1Schools.map((s) => (
                        <option key={s._id} value={s._id}>
                          {s.name} ({s.address || s.city})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
              {fieldErrors.selectedSchoolId && (
                <p className="text-[10px] text-rose-600 font-semibold mt-1">{fieldErrors.selectedSchoolId}</p>
              )}
            </div>

            {/* Village / Town and Landmark */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Village / Town
                </label>
                <input
                  type="text"
                  value={villageTown}
                  onChange={(e) => setVillageTown(e.target.value)}
                  placeholder="e.g. Bandra West"
                  className="w-full text-xs p-2.5 border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-pink-200 focus:border-[#F43676] bg-white text-gray-900 font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Landmark
                </label>
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="e.g. Opposite Main School Gate"
                  className="w-full text-xs p-2.5 border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-pink-200 focus:border-[#F43676] bg-white text-gray-900 font-medium"
                />
              </div>
            </div>

            {/* Navigation Buttons */}
            <div className="flex gap-2 pt-2 border-t border-pink-100">
              <button
                type="button"
                onClick={handleClose}
                className="flex-1 py-2.5 border border-gray-300 font-bold text-xs text-gray-600 rounded-xl hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="flex-1 py-2.5 bg-gradient-to-r from-[#F43676] to-[#e02a60] hover:from-[#e02a60] text-white font-bold text-xs rounded-xl shadow-md shadow-pink-500/20 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Continue</span>
                <FaChevronRight className="text-[10px]" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: Tell us what happened */}
        {step === 2 && (
          <div className="space-y-3.5 animate-in fade-in duration-200 max-h-[70vh] overflow-y-auto pr-1">
            <div className="space-y-0.5">
              <h4 className="text-sm font-bold text-gray-900">
                Tell us what happened.
              </h4>
              <p className="text-[11px] text-gray-500 leading-normal">
                Write what happened in your own words - Marathi, Hindi or English. You can also use the mic. We&apos;ll pick out the details.
              </p>
            </div>

            {/* Shop / Establishment Name & Owner Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Shop / establishment name *
                </label>
                <input
                  type="text"
                  required
                  value={shopName}
                  onChange={(e) => {
                    setShopName(e.target.value);
                    if (e.target.value.trim().length >= 2) {
                      setFieldErrors((prev) => ({ ...prev, shopName: "" }));
                    }
                  }}
                  placeholder="e.g. Raju Fast Food / Gupta Pan Corner"
                  className={`w-full text-xs p-2.5 border rounded-xl outline-none focus:ring-2 bg-white text-gray-900 font-medium ${
                    fieldErrors.shopName
                      ? "border-rose-400 focus:ring-rose-200 focus:border-rose-500"
                      : "border-gray-300 focus:ring-pink-200 focus:border-[#F43676]"
                  }`}
                />
                {fieldErrors.shopName && (
                  <p className="text-[10px] text-rose-600 font-semibold mt-1">{fieldErrors.shopName}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Stall Owner Phone Number <span className="text-gray-400 font-normal">(optional)</span>
                </label>
                <input
                  type="tel"
                  value={ownerPhone}
                  onChange={(e) => {
                    setOwnerPhone(e.target.value);
                    const digits = e.target.value.replace(/\D/g, "");
                    if (!e.target.value.trim() || (digits.length >= 10 && digits.length <= 15)) {
                      setFieldErrors((prev) => ({ ...prev, ownerPhone: "" }));
                    }
                  }}
                  placeholder="e.g. 9876543210"
                  className={`w-full text-xs p-2.5 border rounded-xl outline-none focus:ring-2 bg-white text-gray-900 font-medium ${
                    fieldErrors.ownerPhone
                      ? "border-rose-400 focus:ring-rose-200 focus:border-rose-500"
                      : "border-gray-300 focus:ring-pink-200 focus:border-[#F43676]"
                  }`}
                />
                {fieldErrors.ownerPhone && (
                  <p className="text-[10px] text-rose-600 font-semibold mt-1">{fieldErrors.ownerPhone}</p>
                )}
              </div>
            </div>

            {/* Guidance Callout Box (Pink & White Theme) */}
            <div className="bg-pink-50/70 border border-pink-200 rounded-2xl p-3 text-[11px] text-pink-950 space-y-1.5">
              <div className="font-bold flex items-center gap-1.5 text-[#F43676] text-xs">
                <span>📋</span>
                <span>Please include, so we can act fast:</span>
              </div>
              <ul className="space-y-1 text-[10px] text-gray-700 pl-1 font-medium">
                <li className="flex items-start gap-1.5">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span>What exactly was wrong - junk food stall within 50m of school, expired food, tobacco products</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span>The shop / brand / vendor name</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span>Where it is - gate number, corner, footpath or landmark</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span>Add photo evidence or location below</span>
                </li>
              </ul>
            </div>

            {/* Grievance Description Textarea */}
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Describe your grievance *
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (e.target.value.trim().length >= 10) {
                    setFieldErrors((prev) => ({ ...prev, description: "" }));
                  }
                }}
                placeholder="Describe what items are being sold, how close to the school gate they are, and why it poses a health risk..."
                className={`w-full text-xs p-2.5 border rounded-xl outline-none focus:ring-2 bg-white text-gray-900 font-medium resize-none ${
                  fieldErrors.description
                    ? "border-rose-400 focus:ring-rose-200 focus:border-rose-500"
                    : "border-gray-300 focus:ring-pink-200 focus:border-[#F43676]"
                }`}
              />
              {fieldErrors.description && (
                <p className="text-[10px] text-rose-600 font-semibold mt-1">{fieldErrors.description}</p>
              )}

              {/* Speech mic button & live validation status */}
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={handleToggleVoiceInput}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    isRecording
                      ? "bg-rose-500 text-white animate-pulse"
                      : "bg-pink-50 text-[#F43676] hover:bg-pink-100 border border-pink-200"
                  }`}
                >
                  {isRecording ? <FaMicrophoneSlash /> : <FaMicrophone />}
                  <span>{isRecording ? "Listening... Tap to stop" : "🎙️ or speak"}</span>
                </button>

                {description.trim().length >= 10 ? (
                  <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
                    <FaCheckCircle className="text-[9px]" /> Looks good - you can continue
                  </span>
                ) : (
                  <span className="text-[10px] text-gray-400 font-medium">
                    {description.trim().length}/10 chars min
                  </span>
                )}
              </div>
            </div>

            {/* Location Section & Mini Map */}
            <div className="space-y-2.5 border-t border-pink-100 pt-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                  <FaMapMarkerAlt className="text-[#F43676]" /> Stall & School Location *
                </label>
                <div className="flex items-center gap-2">
                  {currentSchool && (
                    <button
                      type="button"
                      onClick={handleCenterOnSchool}
                      title="Center and point map on selected school"
                      className="px-2.5 py-1 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer shadow-2xs"
                    >
                      <span>🎯</span>
                      <span>Point School</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleGetLiveLocation}
                    disabled={gpsLoading}
                    className="px-2.5 py-1 rounded-xl bg-pink-50 hover:bg-pink-100 text-[#F43676] border border-pink-200 text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shadow-2xs"
                  >
                    {gpsLoading ? (
                      <FaSpinner className="animate-spin text-[#F43676]" />
                    ) : (
                      <span>📍</span>
                    )}
                    <span>Recapture my location</span>
                  </button>
                </div>
              </div>

              {/* Active Target School Pill with 50m violation info */}
              {currentSchool && (
                <div className="flex items-center justify-between bg-indigo-50/90 border border-indigo-200 rounded-xl px-3 py-1.5 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm">🏫</span>
                    <div className="truncate">
                      <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider block">
                        Target School Pinpointed
                      </span>
                      <span className="font-bold text-indigo-950 text-xs truncate block">
                        {currentSchool.name}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCenterOnSchool}
                    className="text-[11px] font-bold text-indigo-700 hover:text-indigo-900 underline ml-2 shrink-0 cursor-pointer flex items-center gap-1"
                  >
                    <span>Point School</span>
                    <span>🎯</span>
                  </button>
                </div>
              )}

              {/* Embedded Mini-Map Container with 2D & 360° Street View Pinning */}
              <div
                className={`relative rounded-2xl overflow-hidden border-2 bg-slate-100 shadow-inner transition-all ${
                  isMiniStreetView ? "h-64" : "h-52"
                } ${
                  fieldErrors.location ? "border-rose-400" : "border-pink-200"
                }`}
              >
                <div ref={miniMapRef} className="w-full h-full" />

                {/* Floating 2D / Satellite / 360° View Mode Switcher */}
                <div className="absolute top-2 right-2 z-30 bg-white/95 backdrop-blur-md p-0.5 rounded-xl shadow-md border border-pink-100 flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => switchMiniMapType("roadmap")}
                    className={`px-2 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                      !isMiniStreetView && miniMapType === "roadmap"
                        ? "bg-gradient-to-r from-[#F43676] to-[#e02a60] text-white shadow-xs"
                        : "text-gray-700 hover:bg-pink-50 hover:text-[#F43676]"
                    }`}
                  >
                    🗺️ 2D
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMiniMapType("hybrid")}
                    className={`px-2 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                      !isMiniStreetView && miniMapType === "hybrid"
                        ? "bg-gradient-to-r from-[#F43676] to-[#e02a60] text-white shadow-xs"
                        : "text-gray-700 hover:bg-pink-50 hover:text-[#F43676]"
                    }`}
                  >
                    🛰️ Sat
                  </button>
                  <button
                    type="button"
                    onClick={toggleMiniStreetView}
                    disabled={svLoading}
                    className={`px-2 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer flex items-center gap-1 disabled:opacity-60 ${
                      isMiniStreetView
                        ? "bg-amber-600 text-white shadow-xs"
                        : "text-gray-700 hover:bg-amber-50 hover:text-amber-600"
                    }`}
                  >
                    {svLoading ? (
                      <FaSpinner className="animate-spin text-[9px]" />
                    ) : (
                      <FaCamera className="text-[9px]" />
                    )}
                    <span>{svLoading ? "..." : "360°"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetMiniMap}
                    title="Reset map to starting school position"
                    className="px-2 py-1 rounded-lg text-[10px] font-black text-gray-700 hover:bg-gray-100 hover:text-[#F43676] transition-all cursor-pointer flex items-center gap-1 border-l border-pink-100 pl-2"
                  >
                    <FaRedo className="text-[9px]" />
                    <span>Reset</span>
                  </button>
                </div>

                {/* Floating 2D Map Badges */}
                {!isMiniStreetView && (
                  <>
                    <div className="absolute top-2 left-2 flex flex-col gap-1 pointer-events-none">
                      <div className="bg-indigo-700/90 text-white backdrop-blur-xs px-2 py-0.5 rounded-md text-[10px] font-bold shadow-xs flex items-center gap-1">
                        <span>🏫</span> School Center
                      </div>
                      <div className="bg-[#F43676]/90 text-white backdrop-blur-xs px-2 py-0.5 rounded-md text-[10px] font-bold shadow-xs flex items-center gap-1">
                        <span>⭕</span> 50m Violation Zone
                      </div>
                    </div>

                    <div className="absolute bottom-2 left-2 bg-white/95 backdrop-blur-xs px-2.5 py-1 rounded-lg text-[10px] font-bold text-gray-800 shadow-sm border border-pink-100 flex items-center gap-1 pointer-events-none">
                      <span className="text-rose-500">📍</span>
                      <span>Drag red marker or switch to 360° to pinpoint stall</span>
                    </div>
                  </>
                )}

                {/* 360° Double-Click Dropped Pin & Pin Stall Here Popup */}
                {isMiniStreetView && miniStreetViewPin && (
                  <div
                    className="absolute z-40 -translate-x-1/2 -translate-y-full pointer-events-auto select-none"
                    style={{ left: miniStreetViewPin.x, top: miniStreetViewPin.y }}
                  >
                    <div className="bg-white/95 backdrop-blur-md px-2.5 py-2 rounded-xl border border-pink-200 shadow-xl min-w-[165px] text-xs space-y-1.5 mb-1">
                      <div className="flex items-center justify-between gap-1 border-b border-gray-100 pb-1">
                        <span className="font-extrabold text-gray-900 text-[10px] flex items-center gap-1">
                          <span className="text-[#F43676]">📍</span>
                          <span>Spotted Stall</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setMiniStreetViewPin(null)}
                          className="text-gray-400 hover:text-gray-700 p-0.5 cursor-pointer"
                        >
                          <FaTimes className="text-[9px]" />
                        </button>
                      </div>
                      {miniStreetViewPin.distance !== null && (
                        <div
                          className={`text-[10px] font-bold ${
                            miniStreetViewPin.isInside50m ? "text-rose-600" : "text-gray-600"
                          }`}
                        >
                          {miniStreetViewPin.isInside50m
                            ? `🚨 ${miniStreetViewPin.distance}m from School`
                            : `${miniStreetViewPin.distance}m from School`}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          applyMiniStreetViewCoords(miniStreetViewPin.lat, miniStreetViewPin.lng)
                        }
                        className="w-full py-1 px-2.5 bg-gradient-to-r from-[#F43676] to-[#e02a60] text-white font-black text-[10px] rounded-lg shadow-xs cursor-pointer"
                      >
                        📍 Pin Stall Here
                      </button>
                    </div>
                    <div className="flex flex-col items-center">
                      <div className="w-6 h-6 rounded-full bg-[#F43676] text-white flex items-center justify-center text-[10px] shadow-md border-2 border-white animate-bounce">
                        📍
                      </div>
                    </div>
                  </div>
                )}

                {/* 360° Bottom Hint & Quick Pin Button */}
                {isMiniStreetView && !miniStreetViewPin && (
                  <div className="absolute bottom-2 left-2 right-2 z-30 flex items-center justify-between gap-2">
                    <div className="bg-black/70 backdrop-blur-md text-white text-[10px] font-semibold px-2.5 py-1 rounded-full border border-white/20 shadow-md truncate">
                      💡 Double-click any stall to drop pin
                    </div>
                    <button
                      type="button"
                      onClick={handlePinCurrent360Spot}
                      className="shrink-0 px-2.5 py-1 rounded-full bg-gradient-to-r from-[#F43676] to-[#e02a60] text-white text-[10px] font-bold shadow-md cursor-pointer hover:brightness-105"
                    >
                      📍 Pin This View
                    </button>
                  </div>
                )}
              </div>
              {svMessage && (
                <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 font-semibold">
                  {svMessage}
                </p>
              )}
              {fieldErrors.location && (
                <p className="text-[10px] text-rose-600 font-semibold">{fieldErrors.location}</p>
              )}

              {/* Distance Meter Status */}
              {liveDistance !== null && (
                <div
                  className={`p-2.5 rounded-xl text-[11px] font-semibold flex items-center justify-between ${
                    liveDistance <= 50
                      ? "bg-rose-50 border border-rose-200 text-rose-700"
                      : "bg-pink-50/50 border border-pink-100 text-gray-600"
                  }`}
                >
                  <span>
                    Calculated Distance: <strong>{liveDistance} meters</strong> from school
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase ${
                      liveDistance <= 50
                        ? "bg-[#F43676] text-white"
                        : "bg-gray-200 text-gray-700"
                    }`}
                  >
                    {liveDistance <= 50 ? "⚠️ Inside 50m Violation" : "Outside 50m"}
                  </span>
                </div>
              )}
            </div>

            {/* Evidence Photos Upload */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <label className="block text-xs font-bold text-gray-700 flex items-center gap-1">
                  <FaCamera className="text-[#F43676]" /> Evidence Photos (Max 5)
                </label>
                <span className="text-[10px] font-medium text-pink-600">
                  You can add visiting / business card image also
                </span>
              </div>
              <div className="flex items-center gap-2">
                <label className="flex-1 cursor-pointer">
                  <div className="flex items-center justify-center gap-2 text-xs p-2 border-2 border-dashed border-pink-200 rounded-xl text-gray-500 hover:border-[#F43676] hover:text-[#F43676] transition-colors bg-pink-50/20">
                    <FaCamera />
                    <span>
                      {imageFiles.length >= 5
                        ? "5/5 photos uploaded"
                        : "Tap to add stall or visiting card photos"}
                    </span>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleAddImages}
                    disabled={imageFiles.length >= 5}
                    className="hidden"
                  />
                </label>
              </div>

              {imageFiles.length > 0 && (
                <div className="flex gap-2 overflow-x-auto py-1">
                  {imageFiles.map((file, i) => (
                    <div key={i} className="relative group shrink-0">
                      <img
                        src={URL.createObjectURL(file)}
                        alt="Evidence"
                        className="w-14 h-12 object-cover rounded-lg border border-pink-200"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(i)}
                        className="absolute -top-1.5 -right-1.5 bg-[#F43676] text-white rounded-full p-0.5 text-[9px] cursor-pointer"
                      >
                        <FaTimes />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Navigation Buttons */}
            <div className="flex gap-2 pt-2 border-t border-pink-100">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2.5 border border-gray-300 font-bold text-xs text-gray-600 rounded-xl hover:bg-gray-50 flex items-center gap-1 cursor-pointer"
              >
                <FaChevronLeft className="text-[10px]" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="flex-1 py-2.5 bg-gradient-to-r from-[#F43676] to-[#e02a60] hover:from-[#e02a60] text-white font-bold text-xs rounded-xl shadow-md shadow-pink-500/20 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Review & Confirm</span>
                <FaChevronRight className="text-[10px]" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Review & Submit */}
        {step === 3 && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="space-y-0.5">
              <h4 className="text-sm font-bold text-gray-900">
                Review your grievance details
              </h4>
              <p className="text-xs text-gray-500">
                Please ensure coordinates and stall details are correct before sending to enforcement.
              </p>
            </div>

            <div className="bg-pink-50/30 p-4 rounded-2xl border border-pink-100 space-y-2 text-xs">
              <div className="flex justify-between border-b border-pink-100 pb-2">
                <span className="text-gray-500 font-medium">Stall Name:</span>
                <span className="font-bold text-gray-900">{shopName}</span>
              </div>

              {ownerPhone.trim() && (
                <div className="flex justify-between border-b border-pink-100 pb-2">
                  <span className="text-gray-500 font-medium">Stall Owner Phone:</span>
                  <span className="font-bold text-gray-900">{ownerPhone.trim()}</span>
                </div>
              )}

              <div className="flex justify-between border-b border-pink-100 pb-2">
                <span className="text-gray-500 font-medium">Target School:</span>
                <span className="font-bold text-gray-900">{currentSchool?.name || "Target School"}</span>
              </div>

              <div className="flex justify-between border-b border-pink-100 pb-2">
                <span className="text-gray-500 font-medium">District & Landmark:</span>
                <span className="font-bold text-gray-900">
                  {selectedCity} {landmark ? `• ${landmark}` : ""}
                </span>
              </div>

              <div className="flex justify-between border-b border-pink-100 pb-2">
                <span className="text-gray-500 font-medium">Calculated Distance:</span>
                <span className="font-extrabold text-[#F43676]">
                  {liveDistance !== null ? `${liveDistance} meters` : "Pending GPS"}
                </span>
              </div>

              {description && (
                <div className="pt-1">
                  <span className="text-gray-500 font-medium block mb-0.5">Grievance Note:</span>
                  <p className="text-gray-700 bg-white p-2 rounded-xl border border-pink-100 text-[11px] leading-relaxed">
                    {description}
                  </p>
                </div>
              )}

              {imageFiles.length > 0 && (
                <div className="pt-1">
                  <span className="text-gray-500 font-medium block mb-1">
                    Attached Photos ({imageFiles.length}):
                  </span>
                  <div className="flex gap-2">
                    {imageFiles.map((file, i) => (
                      <img
                        key={i}
                        src={URL.createObjectURL(file)}
                        alt="Evidence"
                        className="w-12 h-10 object-cover rounded-lg border border-pink-200"
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Submission Buttons */}
            <div className="flex gap-2 pt-2 border-t border-pink-100">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-4 py-2.5 border border-gray-300 font-bold text-xs text-gray-600 rounded-xl hover:bg-gray-50 flex items-center gap-1 cursor-pointer"
              >
                <FaChevronLeft className="text-[10px]" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleSubmit}
                className="flex-1 py-2.5 bg-gradient-to-r from-[#F43676] to-[#e02a60] hover:from-[#e02a60] text-white font-extrabold text-xs rounded-xl shadow-md shadow-pink-500/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <FaSpinner className="animate-spin text-sm" />
                ) : (
                  <>
                    <FaCheckCircle className="text-xs" />
                    <span>Confirm & Submit Stall Report</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
          </>
        )}
      </div>
    </div>
  );
}
