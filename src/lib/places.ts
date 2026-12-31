const CITIES = [
  "Agra", "Ahmedabad", "Amritsar", "Aurangabad", "Bangalore", "Bengaluru", "Bhopal", "Bhubaneswar", "Chandigarh", "Chennai",
  "Coimbatore", "Dehradun", "Delhi", "New Delhi", "Delhi NCR", "Faridabad", "Ghaziabad", "Goa", "Gurgaon", "Gurugram", "Guwahati",
  "Hubli", "Hyderabad", "Indore", "Jaipur", "Jamshedpur", "Jodhpur", "Kanpur", "Kochi", "Kolkata", "Kota", "Kozhikode", "Lucknow",
  "Ludhiana", "Madurai", "Mangalore", "Mangaluru", "Mumbai", "Navi Mumbai", "Mysore", "Mysuru", "Nagpur", "Nashik", "Noida",
  "Greater Noida", "Patna", "Pondicherry", "Puducherry", "Pune", "Raipur", "Rajkot", "Ranchi", "Salem", "Secunderabad", "Surat",
  "Thane", "Thiruvananthapuram", "Tiruchirappalli", "Tirupati", "Trivandrum", "Udaipur", "Vadodara", "Varanasi", "Vijayawada",
  "Visakhapatnam", "Vizag", "Warangal", "Dubai", "London", "New York", "San Francisco", "Seattle", "Boston", "Singapore", "Toronto",
];
const PLACE = new RegExp(`^(?:${CITIES.join("|")}|India)(?:\\s*[-–]?\\s*\\d{6})?(?:\\s*,\\s*[A-Za-z][A-Za-z .]*)*$`, "i");

/** True when the text is only a place, such as "Bengaluru" or "Pune, Maharashtra". */
export const isPlace = (text: string): boolean => PLACE.test(text.trim());
