import { employeePath } from '@/config/employee';
import { PortalPersonData } from '@/data-contracts/employee/data-contracts';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';

/** The employee with this AD account, in the municipality's own domain, as Draken looks them up. */
export const getEmployee = async (apiService: ApiService, adAccount: string, user: User): Promise<PortalPersonData> => {
  const res = await apiService.get<PortalPersonData>({
    url: employeePath('portalpersondata', 'PERSONAL', encodeURIComponent(adAccount)),
    sentBy: user,
  });
  return res.data;
};
