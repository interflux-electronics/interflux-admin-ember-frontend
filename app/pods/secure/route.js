import Route from '@ember/routing/route';
import { service } from '@ember/service';
import { action } from '@ember/object';

export default class SecureRoute extends Route {
  @service api;
  @service auth;
  @service store;

  async model() {
    if (!this.auth.rt) {
      console.error('no refresh token');
      return this.auth.reset();
    }

    console.log('✅ rt');

    if (!this.auth.at) {
      await this.auth.refresh();

      if (!this.auth.at) {
        console.error('refresh failed');
        return this.auth.reset();
      }
    }

    console.log('✅ at');

    if (!this.auth.user) {
      await this.auth.retrieveAuthUser();

      if (!this.auth.user) {
        console.error('fetching auth user failed');
        return this.auth.reset();
      }
    }

    console.log('✅ auth user', this.auth.user.email);
  }

  @action
  error(response) {
    console.error('secure route model error');
    console.error(response);

    // Reset all auth tokens and data without redirecting to login.
    this.auth.reset(false);

    // Returning true allows the error to bubble up the route tree which triggers the error
    // templates to show
    return true;
  }
}
