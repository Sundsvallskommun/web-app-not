// Personal data for tests, kept in one place like the backend's tests/helpers/mock-data.ts. Use these rather than
// writing real-looking numbers, phone numbers or e-mail addresses in a test.

// IMPORTANT
// The value below is a test person number from Skatteverket, it is not a real person number
export const mockPersonNumber = '199001012385';
// The same test person number as a handler may type it.
export const mockPersonNumberDashed = '19900101-2385';
// The same test person number in its 10-digit form, which is also the organization number of a sole trader it owns.
export const mockPersonNumberShort = '9001012385';

// The value below is an organization number for testing, it is not a real organization number.
export const mockOrganizationNumber = '5560269986';

// Phone numbers in the 070-17 40 xx range set aside for fiction, not real subscribers.
export const mockPhoneNumber = '0701740635';
// The same phone number as a handler may type it.
export const mockPhoneNumberFormatted = '070-174 06 35';

export const mockEmail = 'a@example.com';
export const mockSecondaryEmail = 'b@example.com';

// Names and addresses, made up for tests.
export const mockFirstName = 'Anna';
export const mockLastName = 'Andersson';
export const mockSecondaryFirstName = 'Test';
export const mockSecondaryLastName = 'Testsson';
export const mockOrganizationName = 'Testbolaget AB';
export const mockSoleTraderName = 'Testfirman';
export const mockAssociationName = 'Testföreningen';
export const mockStreet = 'Storgatan 1';
export const mockSecondaryStreet = 'Lillgatan 2';
export const mockTertiaryStreet = 'Torggatan 3';
export const mockZipCode = '851 85';
export const mockCity = 'Sundsvall';

// AD usernames and display names, made up for tests: the handler signed in, colleagues and admins.
export const mockAdUsername = 'abc01abc';
export const mockAdDisplayName = 'Adminsson Admin';
export const mockSecondaryAdUsername = 'xyz01xyz';
export const mockSecondaryAdDisplayName = 'Annan Admin';
export const mockTertiaryAdUsername = 'def02def';
export const mockOwnAdUsername = 'mym01me';
export const mockOwnAdDisplayName = 'Mig Själv';
export const mockColleagueAdUsername = 'kol01leg';
export const mockColleagueAdDisplayName = 'Kollega Kollegsson';
export const mockOtherAdUsername = 'and01ann';
export const mockOtherAdDisplayName = 'Annan Andersson';

// Properties, made up for tests: a designation as the map shows it, and with the municipality as estate-info and the
// errand keep it.
export const mockPropertyTract = 'TESTTRAKTEN';
export const mockPropertyDesignation = 'TESTTRAKTEN 1:1';
export const mockFullPropertyDesignation = 'SUNDSVALL TESTTRAKTEN 1:1';
export const mockSecondaryPropertyDesignation = 'TESTTRAKTEN 2:2';
export const mockDistrictName = 'Testdistriktet';
// A point in central Sundsvall (WGS84), as a click on the map gives it; it is no one's address.
export const mockLatitude = 62.390812;
export const mockLongitude = 17.306943;
